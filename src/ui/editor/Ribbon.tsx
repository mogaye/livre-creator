import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  BookMarked,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Columns,
  Copy,
  Eraser,
  FileDown,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FlipHorizontal,
  FlipVertical,
  Grid,
  Group,
  Highlighter,
  Image as ImageIcon,
  Indent,
  Italic,
  Layers,
  List,
  ListOrdered,
  Maximize2,
  MousePointer2,
  Palette,
  PenTool,
  Pencil,
  PieChart,
  Play,
  Printer,
  RefreshCw,
  Ruler,
  Scissors,
  Search,
  Shapes,
  Sigma,
  Sparkles,
  Square,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Trash2,
  Type,
  Underline,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CalloutVariant,
  CanvasElement,
  ChartType,
  FlowBlock,
  ImageFramePreset,
  PageFormatKey,
  ShapeKind,
  TablePreset,
  WrapMode,
} from '../../core/model/types';
import { CALLOUT_PRESETS, createId } from '../../core/model/defaults';
import { EDITORIAL_FONTS, THEMES } from '../../core/themes/themes';
import { PAGE_FORMATS } from '../../core/layout/units';
import { PAGE_TEMPLATE_PRESETS } from '../../core/templates/templates';
import { addChapterToDocument, applyThemeToDocument } from '../../core/editorial/editorialTools';
import { autoFixTypography } from '../../core/preflight/preflightEngine';
import { exportDocumentToPdfBytes, pdfBytesToBlob } from '../../core/export/pdfExporter';
import { exportDocumentToDocxBlob } from '../../core/export/docxExporter';
import { exportDocumentToPptxBlob } from '../../core/export/pptxExporter';
import { parseCsvRows } from '../../core/import/documentImporter';
import { type RibbonTabId, useBookStudio } from '../../state/useBookStudio';

const TABS: { id: RibbonTabId; label: string }[] = [
  { id: 'accueil', label: 'Accueil' },
  { id: 'insertion', label: 'Insertion' },
  { id: 'mise-en-page', label: 'Mise en page' },
  { id: 'conception', label: 'Conception' },
  { id: 'dessin', label: 'Dessin' },
  { id: 'formes', label: 'Formes' },
  { id: 'images', label: 'Images' },
  { id: 'tableaux', label: 'Tableaux' },
  { id: 'graphiques', label: 'Graphiques' },
  { id: 'references', label: 'Références' },
  { id: 'revision', label: 'Révision' },
  { id: 'affichage', label: 'Affichage' },
  { id: 'animation', label: 'Animation et présentation' },
  { id: 'exportation', label: 'Exportation' },
];

const SHAPE_GALLERY: { kind: ShapeKind; label: string; group: string }[] = [
  { kind: 'rectangle', label: 'Rectangle', group: 'Simples' },
  { kind: 'rounded-rect', label: 'Rect. arrondi', group: 'Simples' },
  { kind: 'circle', label: 'Cercle', group: 'Simples' },
  { kind: 'triangle', label: 'Triangle', group: 'Simples' },
  { kind: 'diamond', label: 'Losange', group: 'Simples' },
  { kind: 'hexagon', label: 'Hexagone', group: 'Simples' },
  { kind: 'arrow-right', label: 'Flèche droite', group: 'Communication' },
  { kind: 'arrow-double', label: 'Flèche double', group: 'Communication' },
  { kind: 'ribbon', label: 'Ruban', group: 'Communication' },
  { kind: 'badge', label: 'Badge', group: 'Communication' },
  { kind: 'speech-bubble', label: 'Bulle dialogue', group: 'Communication' },
  { kind: 'thought-bubble', label: 'Bulle pensée', group: 'Communication' },
  { kind: 'process-box', label: 'Bloc processus', group: 'Diagrammes' },
  { kind: 'cycle-ring', label: 'Cycle', group: 'Diagrammes' },
  { kind: 'pyramid', label: 'Pyramide', group: 'Diagrammes' },
  { kind: 'timeline-node', label: 'Chronologie', group: 'Diagrammes' },
  { kind: 'star', label: 'Étoile', group: 'Décoratives' },
  { kind: 'heart', label: 'Cœur', group: 'Décoratives' },
  { kind: 'cloud', label: 'Nuage', group: 'Décoratives' },
  { kind: 'lightning', label: 'Éclair', group: 'Décoratives' },
  { kind: 'sun', label: 'Soleil', group: 'Décoratives' },
  { kind: 'wave', label: 'Vague', group: 'Décoratives' },
];

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const RibbonGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="flex flex-col justify-between px-3 border-r border-[var(--bs-border)]/70 last:border-r-0 shrink-0">
    <div className="flex items-center gap-1 flex-nowrap">{children}</div>
    <div className="text-[9.5px] font-medium text-[var(--bs-muted)]/80 text-center mt-1 tracking-wide whitespace-nowrap">{title}</div>
  </div>
);

const RibBtn: React.FC<{
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  children: React.ReactNode;
}> = ({ onClick, active, disabled, title, children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition disabled:opacity-35 ${
      active
        ? 'bg-blue-600 text-white shadow-xs'
        : 'hover:bg-[var(--bs-surface-alt)] text-[var(--bs-text)]'
    }`}
  >
    {children}
  </button>
);

export const Ribbon: React.FC = () => {
  const {
    doc,
    layout,
    activePageIndex,
    selectedBlockId,
    selectedElementIds,
    activeRibbonTab,
    setActiveRibbonTab,
    ribbonCollapsed,
    setRibbonCollapsed,
    activeTool,
    setActiveTool,
    drawColor,
    setDrawColor,
    drawWidthPt,
    setDrawWidthPt,
    preferences,
    updatePreferences,
    mutateDoc,
    updateBlock,
    insertBlockAfter,
    addCanvasElement,
    updateCanvasElement,
    updateRunFormattingForBlock,
    applyStyleToBlock,
    copySelectedElements,
    cutSelectedElements,
    pasteElements,
    duplicateSelectedElements,
    groupSelectedElements,
    ungroupSelectedElements,
    alignSelectedElements,
    reorderElementZ,
    setActiveModal,
    createManualSnapshot,
    showToast,
  } = useBookStudio();

  const imageUploadRef = useRef<HTMLInputElement | null>(null);
  const csvUploadRef = useRef<HTMLInputElement | null>(null);
  const replaceImgRef = useRef<HTMLInputElement | null>(null);

  const [tableRows, setTableRows] = useState(4);
  const [tableCols, setTableCols] = useState(3);
  const [fontFilter, setFontFilter] = useState('');

  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];
  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId) ?? doc.flow[0];
  const selectedElement = doc.elements.find((e) => e.id === selectedElementIds[0]);

  const currentRun = selectedBlock?.runs[0] ?? {};
  const currentStyle = (selectedBlock && doc.styles[selectedBlock.styleId]) ?? doc.styles.body;
  const currentFont = currentRun.fontFamily ?? currentStyle.fontFamily;
  const currentFontSize = currentRun.fontSizePt ?? currentStyle.fontSizePt;

  const insertShape = (kind: ShapeKind, label: string) => {
    const pageId = activePage?.id ?? `page-${activePageIndex + 1}`;
    const el: CanvasElement = {
      id: createId('shp'),
      pageIndex: activePageIndex,
      pageId,
      type: 'shape',
      layerName: label,
      xMm: 45,
      yMm: 65,
      widthMm: 52,
      heightMm: 36,
      rotationDeg: 0,
      zIndex: doc.elements.length + 1,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'in-front',
      anchorType: 'page',
      fillColor: '#DBEAFE',
      strokeColor: '#2563EB',
      strokeWidthPt: 1.5,
      borderRadiusMm: 2,
      shapeData: { shapeKind: kind, labelRuns: [] },
    };
    addCanvasElement(el, `Insertion forme ${label}`);
  };

  const insertCalloutElement = (variant: CalloutVariant) => {
    const preset = CALLOUT_PRESETS[variant];
    if (selectedBlock && !selectedElement) {
      insertBlockAfter(
        selectedBlock.id,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock.chapterId,
          type: 'callout',
          styleId: 'callout',
          runs: [{ text: `Contenu de l’encadré « ${preset.label} ». Modifiez ce texte librement.` }],
          callout: { variant, title: preset.label, stylePreset: 'accent-left' },
        },
        `Encadré ${preset.label}`
      );
      return;
    }
    addCanvasElement(
      {
        id: createId('cal'),
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'callout',
        layerName: `Encadré ${preset.label}`,
        xMm: 24,
        yMm: 70,
        widthMm: 160,
        heightMm: 34,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        calloutData: {
          variant,
          title: preset.label,
          runs: [{ text: 'Saisissez ici le contenu pédagogique clé.' }],
          stylePreset: 'accent-left',
        },
      },
      `Encadré libre ${preset.label}`
    );
  };

  const insertFreeTextBox = () => {
    addCanvasElement(
      {
        id: createId('txt'),
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'text',
        layerName: 'Zone de texte libre',
        xMm: 35,
        yMm: 60,
        widthMm: 95,
        heightMm: 32,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'in-front',
        anchorType: 'page',
        fillColor: '#FFFFFF',
        strokeColor: '#CBD5E1',
        strokeWidthPt: 0.8,
        borderRadiusMm: 2,
        textData: {
          runs: [{ text: 'Double-cliquez pour modifier ce bloc de texte libre.' }],
          align: 'left',
          verticalAlign: 'top',
          paddingMm: 3,
          lineHeight: 1.4,
        },
      },
      'Zone de texte libre'
    );
  };

  const insertTable = (asCanvasElement: boolean, preset: TablePreset = 'academic') => {
    const rows = Array.from({ length: tableRows }, (_, r) =>
      Array.from({ length: tableCols }, (_, c) => ({
        id: createId('cell'),
        runs: [{ text: r === 0 ? `Colonne ${c + 1}` : `Donnée ${r}.${c + 1}`, bold: r === 0 }],
        bold: r === 0,
      }))
    );
    const tableData = {
      rows,
      preset,
      headerRows: 1,
      repeatHeader: true,
      keepTogether: true,
      borderColor: '#CBD5E1',
      cellPaddingMm: 2,
    };

    if (!asCanvasElement) {
      insertBlockAfter(
        selectedBlock?.id ?? null,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock?.chapterId,
          type: 'table',
          styleId: 'body',
          runs: [],
          table: tableData,
        },
        'Insertion tableau'
      );
    } else {
      addCanvasElement(
        {
          id: createId('tbl'),
          pageIndex: activePageIndex,
          pageId: activePage?.id ?? 'page-1',
          type: 'table',
          layerName: 'Tableau libre',
          xMm: 25,
          yMm: 80,
          widthMm: 150,
          heightMm: 42,
          rotationDeg: 0,
          zIndex: doc.elements.length + 1,
          opacity: 1,
          locked: false,
          visible: true,
          wrapMode: 'top-bottom',
          anchorType: 'page',
          tableData,
        },
        'Insertion tableau libre'
      );
    }
  };

  const insertChart = (chartType: ChartType, title: string) => {
    addCanvasElement(
      {
        id: createId('cht'),
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'chart',
        layerName: `Graphique ${title}`,
        xMm: 30,
        yMm: 75,
        widthMm: 130,
        heightMm: 75,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        fillColor: '#FFFFFF',
        strokeColor: '#CBD5E1',
        strokeWidthPt: 0.8,
        borderRadiusMm: 2,
        chartData: {
          chartType,
          title,
          labels: ['Trim. 1', 'Trim. 2', 'Trim. 3', 'Trim. 4'],
          series: [
            { id: 's1', name: 'Série A', color: '#2563EB', values: [35, 58, 72, 94] },
            { id: 's2', name: 'Série B', color: '#059669', values: [28, 44, 65, 81] },
          ],
          showLegend: true,
          showValues: true,
          showGrid: true,
        },
      },
      `Graphique ${title}`
    );
  };

  const handleImageFileSelected = (e: React.ChangeEvent<HTMLInputElement>, replaceMode = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      if (replaceMode && selectedElement && selectedElement.type === 'image') {
        updateCanvasElement(
          selectedElement.id,
          {
            imageData: {
              ...selectedElement.imageData!,
              src,
              alt: file.name,
            },
          },
          'Remplacement image'
        );
        showToast('Image remplacée en conservant sa position');
      } else {
        addCanvasElement(
          {
            id: createId('img'),
            pageIndex: activePageIndex,
            pageId: activePage?.id ?? 'page-1',
            type: 'image',
            layerName: file.name.replace(/\.[^.]+$/, ''),
            xMm: 35,
            yMm: 60,
            widthMm: 90,
            heightMm: 64,
            rotationDeg: 0,
            zIndex: doc.elements.length + 1,
            opacity: 1,
            locked: false,
            visible: true,
            wrapMode: 'top-bottom',
            anchorType: 'page',
            imageData: {
              src,
              alt: file.name,
              caption: '',
              frame: 'rounded',
              filters: { brightness: 100, contrast: 100, saturate: 100 },
            },
          },
          'Insertion image'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCsvTableImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvRows(text);
    if (parsed.length > 0) {
      const rows = parsed.map((cols, rIdx) =>
        cols.map((val) => ({
          id: createId('c'),
          runs: [{ text: val, bold: rIdx === 0 }],
          bold: rIdx === 0,
        }))
      );
      insertBlockAfter(
        selectedBlock?.id ?? null,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock?.chapterId,
          type: 'table',
          styleId: 'body',
          runs: [],
          table: {
            rows,
            preset: 'academic',
            headerRows: 1,
            repeatHeader: true,
            keepTogether: true,
            borderColor: '#CBD5E1',
            cellPaddingMm: 2,
          },
        },
        'Import tableau CSV'
      );
      showToast(`Tableau importé (${rows.length} lignes)`);
    }
    e.target.value = '';
  };

  const updateSection = (patch: Partial<typeof activeSection>, label: string) => {
    mutateDoc(
      (prev) => ({
        ...prev,
        sections: prev.sections.map((s) => (s.id === activeSection.id ? { ...s, ...patch } : s)),
      }),
      label
    );
  };

  return (
    <div className="no-print border-b border-[var(--bs-border)] bg-[var(--bs-surface)] select-none shrink-0">
      <input
        ref={imageUploadRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleImageFileSelected(e, false)}
        className="hidden"
      />
      <input
        ref={replaceImgRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleImageFileSelected(e, true)}
        className="hidden"
      />
      <input ref={csvUploadRef} type="file" accept=".csv,.txt" onChange={handleCsvTableImport} className="hidden" />

      {/* Onglets du ruban (14 obligatoires) */}
      <div className="flex items-center justify-between px-4 h-9 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/60">
        <div className="flex items-center gap-0.5 overflow-x-auto bs-no-scrollbar">
          {TABS.map((tab) => {
            const active = activeRibbonTab === tab.id && !ribbonCollapsed;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (activeRibbonTab === tab.id) {
                    setRibbonCollapsed(!ribbonCollapsed);
                  } else {
                    setActiveRibbonTab(tab.id);
                    setRibbonCollapsed(false);
                  }
                }}
                title={active ? 'Cliquer pour replier le ruban' : `Ouvrir l'onglet ${tab.label}`}
                className={`px-2.5 py-1.5 text-[11.5px] font-semibold whitespace-nowrap rounded-t-lg border-b-2 transition shrink-0 ${
                  active
                    ? 'border-blue-600 text-blue-600 bg-[var(--bs-surface)]'
                    : 'border-transparent text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface)]/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setRibbonCollapsed(!ribbonCollapsed)}
          title={ribbonCollapsed ? 'Déplier le ruban' : 'Replier le ruban pour agrandir la page'}
          className="px-2 py-1 rounded-md text-[11px] font-medium text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface)] shrink-0 ml-2 flex items-center gap-1 transition"
        >
          {ribbonCollapsed ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Outils</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Replier</span>
            </>
          )}
        </button>
      </div>

      {/* Corps du ruban compact */}
      {!ribbonCollapsed && (
        <div className="px-3 py-2 flex items-stretch gap-1 overflow-x-auto bs-no-scrollbar min-h-[58px]">
          {/* 1. ACCUEIL */}
          {activeRibbonTab === 'accueil' && (
            <>
              <RibbonGroup title="Presse-papiers">
                <RibBtn onClick={copySelectedElements} disabled={selectedElementIds.length === 0} title="Copier objet (Ctrl+C)">
                  <Copy className="w-3.5 h-3.5" /> Copier
                </RibBtn>
                <RibBtn onClick={duplicateSelectedElements} disabled={selectedElementIds.length === 0} title="Dupliquer objet (Ctrl+D)">
                  Dupliquer
                </RibBtn>
                <RibBtn onClick={cutSelectedElements} disabled={selectedElementIds.length === 0} title="Couper objet (Ctrl+X)">
                  <Scissors className="w-3.5 h-3.5" /> Couper
                </RibBtn>
                <RibBtn onClick={pasteElements} title="Coller (Ctrl+V)">
                  <FileText className="w-3.5 h-3.5" /> Coller
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Police & Typographie">
                <select
                  value={currentFont}
                  onChange={(e) => selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { fontFamily: e.target.value })}
                  className="text-xs px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] max-w-[140px]"
                  title="Famille de police"
                >
                  {EDITORIAL_FONTS.filter((f) => !fontFilter || f.name.toLowerCase().includes(fontFilter.toLowerCase())).map(
                    (f) => (
                      <option key={f.name} value={f.cssFamily}>
                        {f.name}
                      </option>
                    )
                  )}
                </select>
                <input
                  type="text"
                  placeholder="Filtrer police"
                  value={fontFilter}
                  onChange={(e) => setFontFilter(e.target.value)}
                  className="w-20 text-[11px] px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
                <select
                  value={currentFontSize}
                  onChange={(e) =>
                    selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { fontSizePt: Number(e.target.value) })
                  }
                  className="text-xs px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  title="Taille (pt)"
                >
                  {[8, 9, 10, 10.5, 11, 12, 13, 14, 16, 18, 22, 26, 32, 40].map((s) => (
                    <option key={s} value={s}>
                      {s} pt
                    </option>
                  ))}
                </select>

                <RibBtn
                  active={Boolean(currentRun.bold)}
                  onClick={() => selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { bold: !currentRun.bold })}
                  title="Gras (Ctrl+B)"
                >
                  <Bold className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={Boolean(currentRun.italic)}
                  onClick={() => selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { italic: !currentRun.italic })}
                  title="Italique (Ctrl+I)"
                >
                  <Italic className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={Boolean(currentRun.underline)}
                  onClick={() =>
                    selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { underline: !currentRun.underline })
                  }
                  title="Souligné (Ctrl+U)"
                >
                  <Underline className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={Boolean(currentRun.strike)}
                  onClick={() => selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { strike: !currentRun.strike })}
                  title="Barré"
                >
                  <Strikethrough className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={Boolean(currentRun.sup)}
                  onClick={() =>
                    selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { sup: !currentRun.sup, sub: false })
                  }
                  title="Exposant"
                >
                  <Superscript className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={Boolean(currentRun.sub)}
                  onClick={() =>
                    selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { sub: !currentRun.sub, sup: false })
                  }
                  title="Indice"
                >
                  <Subscript className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  onClick={() =>
                    selectedBlock &&
                    updateRunFormattingForBlock(selectedBlock.id, {
                      textCase: currentRun.textCase === 'upper' ? 'none' : 'upper',
                    })
                  }
                  active={currentRun.textCase === 'upper'}
                  title="Majuscules / Normal"
                >
                  AA
                </RibBtn>
                <label className="flex items-center gap-1 text-[11px] px-1" title="Couleur du texte">
                  <span>A</span>
                  <input
                    type="color"
                    value={currentRun.color || currentStyle.color || '#0F172A'}
                    onChange={(e) => selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { color: e.target.value })}
                    className="w-5 h-5 cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] px-1" title="Surlignage">
                  <Highlighter className="w-3.5 h-3.5" />
                  <input
                    type="color"
                    value={currentRun.bgColor || '#FEF08A'}
                    onChange={(e) => selectedBlock && updateRunFormattingForBlock(selectedBlock.id, { bgColor: e.target.value })}
                    className="w-5 h-5 cursor-pointer border-0 bg-transparent"
                  />
                </label>
              </RibbonGroup>

              <RibbonGroup title="Paragraphe & Listes">
                <RibBtn
                  active={(selectedBlock?.align ?? currentStyle.align) === 'left'}
                  onClick={() => selectedBlock && updateBlock(selectedBlock.id, { align: 'left' }, 'Aligner à gauche')}
                  title="Aligner à gauche"
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={(selectedBlock?.align ?? currentStyle.align) === 'center'}
                  onClick={() => selectedBlock && updateBlock(selectedBlock.id, { align: 'center' }, 'Centrer')}
                  title="Centrer"
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={(selectedBlock?.align ?? currentStyle.align) === 'right'}
                  onClick={() => selectedBlock && updateBlock(selectedBlock.id, { align: 'right' }, 'Aligner à droite')}
                  title="Aligner à droite"
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={(selectedBlock?.align ?? currentStyle.align) === 'justify'}
                  onClick={() => selectedBlock && updateBlock(selectedBlock.id, { align: 'justify' }, 'Justifier')}
                  title="Justifier"
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={selectedBlock?.type === 'list-item' && selectedBlock.listType === 'bullet'}
                  onClick={() =>
                    selectedBlock &&
                    updateBlock(
                      selectedBlock.id,
                      {
                        type: selectedBlock.type === 'list-item' ? 'paragraph' : 'list-item',
                        listType: 'bullet',
                      },
                      'Liste à puces'
                    )
                  }
                  title="Liste à puces"
                >
                  <List className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  active={selectedBlock?.type === 'list-item' && selectedBlock.listType === 'decimal'}
                  onClick={() =>
                    selectedBlock &&
                    updateBlock(
                      selectedBlock.id,
                      {
                        type: selectedBlock.type === 'list-item' ? 'paragraph' : 'list-item',
                        listType: 'decimal',
                      },
                      'Liste numérotée'
                    )
                  }
                  title="Liste numérotée"
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  onClick={() =>
                    selectedBlock &&
                    updateBlock(
                      selectedBlock.id,
                      { firstLineIndentMm: (selectedBlock.firstLineIndentMm ?? 0) > 0 ? 0 : 6 },
                      'Retrait 1re ligne'
                    )
                  }
                  active={(selectedBlock?.firstLineIndentMm ?? 0) > 0}
                  title="Retrait de première ligne"
                >
                  <Indent className="w-3.5 h-3.5" />
                </RibBtn>
                <select
                  value={selectedBlock?.lineHeight ?? currentStyle.lineHeight}
                  onChange={(e) =>
                    selectedBlock && updateBlock(selectedBlock.id, { lineHeight: Number(e.target.value) }, 'Interligne')
                  }
                  className="text-xs px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  title="Interligne"
                >
                  <option value={1}>1.0</option>
                  <option value={1.15}>1.15</option>
                  <option value={1.45}>1.45</option>
                  <option value={1.5}>1.5</option>
                  <option value={2}>2.0</option>
                </select>
              </RibbonGroup>

              <RibbonGroup title="Styles rapides">
                {(['heading-1', 'heading-2', 'heading-3', 'body', 'quote', 'note'] as const).map((sid) => {
                  const st = doc.styles[sid];
                  if (!st) return null;
                  return (
                    <RibBtn
                      key={sid}
                      active={selectedBlock?.styleId === sid}
                      onClick={() => selectedBlock && applyStyleToBlock(selectedBlock.id, st)}
                    >
                      {st.name.split(' ')[0]} {st.role.startsWith('heading') ? st.role.slice(-1) : ''}
                    </RibBtn>
                  );
                })}
              </RibbonGroup>

              <RibbonGroup title="Édition">
                <RibBtn onClick={() => setActiveModal('find-replace')} title="Rechercher et remplacer (Ctrl+F)">
                  <Search className="w-3.5 h-3.5" /> Rechercher
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 2. INSERTION */}
          {activeRibbonTab === 'insertion' && (
            <>
              <RibbonGroup title="Pages & Sauts">
                <RibBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      { id: createId('brk'), sectionId: activeSection.id, type: 'page-break', styleId: 'body', runs: [], breakKind: 'page' },
                      'Saut de page'
                    )
                  }
                >
                  <FilePlus className="w-3.5 h-3.5" /> Saut de page
                </RibBtn>
                <RibBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      { id: createId('brk'), sectionId: activeSection.id, type: 'column-break', styleId: 'body', runs: [], breakKind: 'column' },
                      'Saut de colonne'
                    )
                  }
                >
                  <Columns className="w-3.5 h-3.5" /> Saut colonne
                </RibBtn>
                <RibBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      {
                        id: createId('blk'),
                        sectionId: activeSection.id,
                        chapterId: selectedBlock?.chapterId,
                        type: 'paragraph',
                        styleId: 'body',
                        runs: [{ text: 'Nouveau paragraphe de texte…' }],
                      },
                      'Nouveau paragraphe'
                    )
                  }
                >
                  <Type className="w-3.5 h-3.5" /> Paragraphe
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Composition libre & Médias">
                <RibBtn onClick={insertFreeTextBox}>
                  <Square className="w-3.5 h-3.5" /> Zone de texte libre
                </RibBtn>
                <RibBtn onClick={() => imageUploadRef.current?.click()}>
                  <ImageIcon className="w-3.5 h-3.5" /> Image
                </RibBtn>
                <RibBtn onClick={() => insertTable(false, 'academic')}>
                  <Table2 className="w-3.5 h-3.5" /> Tableau
                </RibBtn>
                <RibBtn onClick={() => insertChart('column', 'Comparatif')}>
                  <BarChart3 className="w-3.5 h-3.5" /> Graphique
                </RibBtn>
                <RibBtn onClick={() => setActiveModal('equation')}>
                  <Sigma className="w-3.5 h-3.5" /> Équation
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Encadrés pédagogiques">
                {(['retenir', 'definition', 'important', 'attention', 'astuce', 'exemple', 'exercice', 'correction'] as CalloutVariant[]).map(
                  (v) => (
                    <RibBtn key={v} onClick={() => insertCalloutElement(v)}>
                      {CALLOUT_PRESETS[v].label}
                    </RibBtn>
                  )
                )}
              </RibbonGroup>

              <RibbonGroup title="Modèles de pages">
                {PAGE_TEMPLATE_PRESETS.map((preset) => (
                  <RibBtn
                    key={preset.id}
                    onClick={() => {
                      const blocks = preset.insertBlocks(activeSection.id, selectedBlock?.chapterId);
                      mutateDoc((prev) => ({ ...prev, flow: [...prev.flow, ...blocks] }), `Page : ${preset.name}`);
                      showToast(`Modèle « ${preset.name} » inséré`);
                    }}
                  >
                    {preset.name}
                  </RibBtn>
                ))}
              </RibbonGroup>
            </>
          )}

          {/* 3. MISE EN PAGE */}
          {activeRibbonTab === 'mise-en-page' && (
            <>
              <RibbonGroup title="Format & Orientation">
                <select
                  value={activeSection.format}
                  onChange={(e) => updateSection({ format: e.target.value as PageFormatKey }, 'Format de page')}
                  className="text-xs px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                >
                  {Object.entries(PAGE_FORMATS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
                {activeSection.format === 'CUSTOM' && (
                  <div className="flex items-center gap-1 text-xs">
                    <input
                      type="number"
                      min={60}
                      max={500}
                      value={activeSection.customWidthMm}
                      onChange={(e) => updateSection({ customWidthMm: Number(e.target.value) }, 'Largeur perso')}
                      className="w-14 px-1.5 py-0.5 border border-[var(--bs-border)] rounded"
                    />
                    ×
                    <input
                      type="number"
                      min={60}
                      max={600}
                      value={activeSection.customHeightMm}
                      onChange={(e) => updateSection({ customHeightMm: Number(e.target.value) }, 'Hauteur perso')}
                      className="w-14 px-1.5 py-0.5 border border-[var(--bs-border)] rounded"
                    />
                    mm
                  </div>
                )}
                <RibBtn
                  active={activeSection.orientation === 'portrait'}
                  onClick={() => updateSection({ orientation: 'portrait' }, 'Orientation Portrait')}
                >
                  Portrait
                </RibBtn>
                <RibBtn
                  active={activeSection.orientation === 'landscape'}
                  onClick={() => updateSection({ orientation: 'landscape' }, 'Orientation Paysage')}
                >
                  Paysage
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Marges & Reliure">
                <RibBtn
                  onClick={() =>
                    updateSection({ margins: { top: 20, bottom: 20, inner: 20, outer: 18, gutter: 4 }, mirrorMargins: false }, 'Marges normales')
                  }
                >
                  Normales
                </RibBtn>
                <RibBtn
                  onClick={() =>
                    updateSection({ margins: { top: 12, bottom: 12, inner: 12, outer: 12, gutter: 2 }, mirrorMargins: false }, 'Marges étroites')
                  }
                >
                  Étroites
                </RibBtn>
                <RibBtn
                  active={activeSection.mirrorMargins}
                  onClick={() =>
                    updateSection(
                      {
                        mirrorMargins: !activeSection.mirrorMargins,
                        margins: { ...activeSection.margins, inner: 22, outer: 16, gutter: 6 },
                      },
                      'Marges livre relié'
                    )
                  }
                >
                  Livre relié (miroir)
                </RibBtn>
                <label className="text-[11px] flex items-center gap-1 px-1">
                  Reliure
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={activeSection.margins.gutter}
                    onChange={(e) =>
                      updateSection({ margins: { ...activeSection.margins, gutter: Number(e.target.value) } }, 'Reliure')
                    }
                    className="w-12 px-1 py-0.5 border border-[var(--bs-border)] rounded bg-[var(--bs-surface-alt)]"
                  />
                  mm
                </label>
              </RibbonGroup>

              <RibbonGroup title="Colonnes & Prépresse">
                {([1, 2, 3] as const).map((cols) => (
                  <RibBtn
                    key={cols}
                    active={activeSection.columns === cols}
                    onClick={() => updateSection({ columns: cols }, `${cols} colonne(s)`)}
                  >
                    {cols} col.
                  </RibBtn>
                ))}
                <label className="text-[11px] flex items-center gap-1 px-1">
                  Fond perdu
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={activeSection.bleedMm}
                    onChange={(e) => updateSection({ bleedMm: Number(e.target.value) }, 'Fond perdu')}
                    className="w-11 px-1 py-0.5 border border-[var(--bs-border)] rounded bg-[var(--bs-surface-alt)]"
                  />
                  mm
                </label>
              </RibbonGroup>
            </>
          )}

          {/* 4. CONCEPTION */}
          {activeRibbonTab === 'conception' && (
            <>
              <RibbonGroup title="15 Thèmes graphiques globaux">
                <div className="flex items-center gap-1.5 py-0.5">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        mutateDoc((prev) => applyThemeToDocument(prev, t.id), `Thème ${t.name}`);
                        showToast(`Thème « ${t.name} » appliqué à tout le document`);
                      }}
                      title={t.description}
                      className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 shrink-0 whitespace-nowrap transition ${
                        doc.themeId === t.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-200 font-bold'
                          : 'border-[var(--bs-border)] hover:border-blue-400'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.palette.primary }} />
                      <span className="w-2.5 h-2.5 rounded-full -ml-2 border border-white" style={{ backgroundColor: t.palette.accent }} />
                      {t.name}
                    </button>
                  ))}
                </div>
              </RibbonGroup>

              <RibbonGroup title="Fond de page & Couverture">
                <select
                  value={activeSection.backgroundPattern ?? 'none'}
                  onChange={(e) =>
                    updateSection(
                      { backgroundPattern: e.target.value as 'none' | 'dots' | 'grid' | 'lined' | 'parchment' },
                      'Motif de page'
                    )
                  }
                  className="text-xs px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                >
                  <option value="none">Fond uni</option>
                  <option value="dots">Papier pointillé</option>
                  <option value="grid">Quadrillage Seyès/Millimétré</option>
                  <option value="lined">Lignes d’écriture</option>
                  <option value="parchment">Papier crème éditorial</option>
                </select>
                <RibBtn onClick={() => setActiveModal('cover-studio')}>
                  <Palette className="w-3.5 h-3.5" /> Studio Couverture
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 5. DESSIN */}
          {activeRibbonTab === 'dessin' && (
            <>
              <RibbonGroup title="Outils de tracé">
                {(
                  [
                    ['select', 'Sélection', MousePointer2],
                    ['pencil', 'Crayon', Pencil],
                    ['pen', 'Stylo', PenTool],
                    ['brush', 'Pinceau', Sparkles],
                    ['highlighter', 'Surligneur', Highlighter],
                    ['line', 'Ligne', Eraser],
                    ['arrow', 'Flèche', ArrowUp],
                  ] as const
                ).map(([toolId, lbl, Icon]) => (
                  <RibBtn key={toolId} active={activeTool === toolId} onClick={() => setActiveTool(toolId)}>
                    <Icon className="w-3.5 h-3.5" /> {lbl}
                  </RibBtn>
                ))}
              </RibbonGroup>
              <RibbonGroup title="Style de trait">
                <label className="text-xs flex items-center gap-1.5">
                  Couleur
                  <input
                    type="color"
                    value={drawColor}
                    onChange={(e) => setDrawColor(e.target.value)}
                    className="w-6 h-6 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="text-xs flex items-center gap-1.5 ml-2">
                  Épaisseur
                  <input
                    type="range"
                    min={1}
                    max={14}
                    step={0.5}
                    value={drawWidthPt}
                    onChange={(e) => setDrawWidthPt(Number(e.target.value))}
                  />
                  <span>{drawWidthPt} pt</span>
                </label>
                <RibBtn
                  onClick={() => {
                    const lastDraw = [...doc.elements]
                      .reverse()
                      .find((e) => e.pageIndex === activePageIndex && e.type === 'drawing');
                    if (lastDraw) {
                      mutateDoc(
                        (prev) => ({ ...prev, elements: prev.elements.filter((e) => e.id !== lastDraw.id) }),
                        'Gommer dernier tracé'
                      );
                    }
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Gommer dernier tracé
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 6. FORMES */}
          {activeRibbonTab === 'formes' && (
            <>
              <RibbonGroup title="Formes géométriques, bulles & diagrammes">
                <div className="flex items-center gap-1">
                  {SHAPE_GALLERY.map((s) => (
                    <RibBtn key={s.kind} onClick={() => insertShape(s.kind, s.label)} title={`${s.group} : ${s.label}`}>
                      <Shapes className="w-3 h-3" /> {s.label}
                    </RibBtn>
                  ))}
                </div>
              </RibbonGroup>

              <RibbonGroup title="Arrangement & Calques">
                <RibBtn onClick={groupSelectedElements} disabled={selectedElementIds.length < 2}>
                  <Group className="w-3.5 h-3.5" /> Grouper
                </RibBtn>
                <RibBtn onClick={ungroupSelectedElements} disabled={selectedElementIds.length === 0}>
                  <Ungroup className="w-3.5 h-3.5" /> Dissocier
                </RibBtn>
                <RibBtn onClick={() => alignSelectedElements('center')} disabled={selectedElementIds.length === 0}>
                  <AlignCenter className="w-3.5 h-3.5" /> Centrer
                </RibBtn>
                <RibBtn
                  onClick={() => selectedElement && reorderElementZ(selectedElement.id, 'front')}
                  disabled={!selectedElement}
                >
                  <ArrowUp className="w-3.5 h-3.5" /> 1er plan
                </RibBtn>
                <RibBtn
                  onClick={() => selectedElement && reorderElementZ(selectedElement.id, 'back')}
                  disabled={!selectedElement}
                >
                  <ArrowDown className="w-3.5 h-3.5" /> Arrière
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 7. IMAGES */}
          {activeRibbonTab === 'images' && (
            <>
              <RibbonGroup title="Importer & Remplacer">
                <RibBtn onClick={() => imageUploadRef.current?.click()}>
                  <ImageIcon className="w-3.5 h-3.5" /> Importer image
                </RibBtn>
                <RibBtn
                  disabled={!selectedElement || selectedElement.type !== 'image'}
                  onClick={() => replaceImgRef.current?.click()}
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Remplacer
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Cadres photo">
                {(['none', 'rounded', 'circle', 'oval', 'polaroid', 'editorial', 'double', 'shadow'] as ImageFramePreset[]).map(
                  (fr) => (
                    <RibBtn
                      key={fr}
                      disabled={!selectedElement || selectedElement.type !== 'image'}
                      active={selectedElement?.imageData?.frame === fr}
                      onClick={() =>
                        selectedElement?.imageData &&
                        updateCanvasElement(
                          selectedElement.id,
                          { imageData: { ...selectedElement.imageData, frame: fr } },
                          `Cadre ${fr}`
                        )
                      }
                    >
                      {fr}
                    </RibBtn>
                  )
                )}
              </RibbonGroup>

              <RibbonGroup title="Habillage & Symétrie">
                {(
                  [
                    ['in-front', 'Devant'],
                    ['behind', 'Derrière'],
                    ['top-bottom', 'Haut/Bas'],
                    ['square', 'Encadré'],
                  ] as [WrapMode, string][]
                ).map(([wm, lbl]) => (
                  <RibBtn
                    key={wm}
                    disabled={!selectedElement}
                    active={selectedElement?.wrapMode === wm}
                    onClick={() => selectedElement && updateCanvasElement(selectedElement.id, { wrapMode: wm }, `Habillage ${lbl}`)}
                  >
                    {lbl}
                  </RibBtn>
                ))}
                <RibBtn
                  disabled={!selectedElement}
                  onClick={() =>
                    selectedElement && updateCanvasElement(selectedElement.id, { flipX: !selectedElement.flipX }, 'Retourner H')
                  }
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn
                  disabled={!selectedElement}
                  onClick={() =>
                    selectedElement && updateCanvasElement(selectedElement.id, { flipY: !selectedElement.flipY }, 'Retourner V')
                  }
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 8. TABLEAUX */}
          {activeRibbonTab === 'tableaux' && (
            <>
              <RibbonGroup title="Dimensions & Insertion">
                <label className="text-xs flex items-center gap-1">
                  Lignes
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={tableRows}
                    onChange={(e) => setTableRows(Number(e.target.value))}
                    className="w-12 px-1 py-0.5 border border-[var(--bs-border)] rounded bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <label className="text-xs flex items-center gap-1">
                  Colonnes
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={tableCols}
                    onChange={(e) => setTableCols(Number(e.target.value))}
                    className="w-12 px-1 py-0.5 border border-[var(--bs-border)] rounded bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <RibBtn onClick={() => insertTable(false, 'academic')}>
                  <Table2 className="w-3.5 h-3.5" /> Tableau fluide
                </RibBtn>
                <RibBtn onClick={() => insertTable(true, 'modern')}>
                  <Layers className="w-3.5 h-3.5" /> Tableau libre
                </RibBtn>
                <RibBtn onClick={() => csvUploadRef.current?.click()}>
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Importer CSV
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Styles prédéfinis">
                {(['simple', 'academic', 'modern', 'colorful', 'minimal', 'comparative', 'pedagogical'] as TablePreset[]).map(
                  (preset) => (
                    <RibBtn
                      key={preset}
                      onClick={() => {
                        if (selectedBlock?.type === 'table' && selectedBlock.table) {
                          updateBlock(selectedBlock.id, { table: { ...selectedBlock.table, preset } }, `Style tableau ${preset}`);
                        } else if (selectedElement?.type === 'table' && selectedElement.tableData) {
                          updateCanvasElement(
                            selectedElement.id,
                            { tableData: { ...selectedElement.tableData, preset } },
                            `Style tableau ${preset}`
                          );
                        } else {
                          insertTable(false, preset);
                        }
                      }}
                    >
                      {preset}
                    </RibBtn>
                  )
                )}
                <RibBtn
                  disabled={selectedBlock?.type !== 'table' && selectedElement?.type !== 'table'}
                  onClick={() => setActiveModal('table-edit')}
                >
                  Modifier cellules / trier
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 9. GRAPHIQUES */}
          {activeRibbonTab === 'graphiques' && (
            <>
              <RibbonGroup title="Types de graphiques vectoriels">
                {(
                  [
                    ['column', 'Colonnes'],
                    ['bar', 'Barres'],
                    ['line', 'Courbes'],
                    ['area', 'Aires'],
                    ['pie', 'Circulaire'],
                    ['donut', 'Anneau'],
                    ['radar', 'Radar'],
                  ] as [ChartType, string][]
                ).map(([ct, lbl]) => (
                  <RibBtn key={ct} onClick={() => insertChart(ct, `Graphique ${lbl}`)}>
                    <PieChart className="w-3.5 h-3.5" /> {lbl}
                  </RibBtn>
                ))}
              </RibbonGroup>
              <RibbonGroup title="Données">
                <RibBtn
                  disabled={selectedElement?.type !== 'chart'}
                  onClick={() => setActiveModal('chart-edit')}
                >
                  Éditer les données du graphique
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 10. RÉFÉRENCES */}
          {activeRibbonTab === 'references' && (
            <>
              <RibbonGroup title="Chapitres & Sommaire">
                <RibBtn
                  onClick={() => {
                    const name = window.prompt('Titre du nouveau chapitre :', 'Nouveau Chapitre');
                    if (name) {
                      const res = addChapterToDocument(doc, name);
                      mutateDoc(() => res.doc, `Ajout chapitre ${name}`);
                      showToast(`Chapitre « ${name} » créé`);
                    }
                  }}
                >
                  <BookMarked className="w-3.5 h-3.5" /> Nouveau chapitre
                </RibBtn>
                <RibBtn
                  onClick={() => {
                    const hasToc = doc.flow.some((b) => b.type === 'toc');
                    if (hasToc) {
                      showToast('Sommaire actualisé automatiquement selon la pagination');
                    } else {
                      const tocBlk: FlowBlock = {
                        id: createId('toc'),
                        sectionId: doc.sections[0].id,
                        type: 'toc',
                        styleId: 'body',
                        runs: [],
                        tocConfig: { title: 'Sommaire', maxLevel: 3, showPageNumbers: true, leaderDots: true, detailed: true },
                      };
                      mutateDoc((prev) => ({ ...prev, flow: [tocBlk, ...prev.flow] }), 'Insertion sommaire');
                      showToast('Sommaire automatique inséré en tête de livre');
                    }
                  }}
                >
                  Sommaire automatique
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="En-têtes, Pieds & Appareil critique">
                <RibBtn
                  active={activeSection.header.enabled}
                  onClick={() =>
                    updateSection(
                      { header: { ...activeSection.header, enabled: !activeSection.header.enabled } },
                      'Basculer en-tête'
                    )
                  }
                >
                  En-tête
                </RibBtn>
                <RibBtn
                  active={activeSection.footer.enabled}
                  onClick={() =>
                    updateSection(
                      { footer: { ...activeSection.footer, enabled: !activeSection.footer.enabled } },
                      'Basculer pied de page'
                    )
                  }
                >
                  Pied de page
                </RibBtn>
                <RibBtn
                  active={activeSection.differentFirstPage}
                  onClick={() =>
                    updateSection({ differentFirstPage: !activeSection.differentFirstPage }, '1re page différente')
                  }
                >
                  1re page isolée
                </RibBtn>
                <RibBtn onClick={() => setActiveModal('notes-biblio')}>
                  <BookmarkPlus className="w-3.5 h-3.5" /> Notes, Biblio, Glossaire & Index
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 11. RÉVISION */}
          {activeRibbonTab === 'revision' && (
            <>
              <RibbonGroup title="Contrôle Qualité & Typographie">
                <RibBtn onClick={() => setActiveModal('preflight')}>
                  Lancer le contrôle prépresse
                </RibBtn>
                <RibBtn
                  onClick={() => {
                    mutateDoc((prev) => autoFixTypography(autoFixTypography(prev, 'fix-double-spaces'), 'fix-fr-punctuation'), 'Correction typographique FR');
                    showToast('Typographie française normalisée');
                  }}
                >
                  Corriger typographie FR
                </RibBtn>
              </RibbonGroup>
              <RibbonGroup title="Commentaires & Versions">
                <RibBtn onClick={() => setActiveModal('notes-biblio')}>
                  Commentaires ({doc.comments.length})
                </RibBtn>
                <RibBtn onClick={() => createManualSnapshot(`Point ${new Date().toLocaleTimeString('fr-FR')}`)}>
                  Créer un instantané
                </RibBtn>
                <RibBtn onClick={() => setActiveModal('history')}>
                  Comparer / Restaurer version
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 12. AFFICHAGE */}
          {activeRibbonTab === 'affichage' && (
            <>
              <RibbonGroup title="Mode d’affichage">
                {(
                  [
                    ['single', 'Page seule'],
                    ['facing', 'Pages en vis-à-vis'],
                    ['grid', 'Multi-pages'],
                    ['flow', 'Flux continu'],
                  ] as const
                ).map(([vm, lbl]) => (
                  <RibBtn
                    key={vm}
                    active={preferences.viewMode === vm}
                    onClick={() => updatePreferences({ viewMode: vm })}
                  >
                    {lbl}
                  </RibBtn>
                ))}
              </RibbonGroup>

              <RibbonGroup title="Zoom">
                <RibBtn onClick={() => updatePreferences({ zoom: Math.max(0.35, Number((preferences.zoom - 0.1).toFixed(2))) })}>
                  <ZoomOut className="w-3.5 h-3.5" />
                </RibBtn>
                <span className="text-xs font-bold px-1.5">{Math.round(preferences.zoom * 100)}%</span>
                <RibBtn onClick={() => updatePreferences({ zoom: Math.min(2.2, Number((preferences.zoom + 0.1).toFixed(2))) })}>
                  <ZoomIn className="w-3.5 h-3.5" />
                </RibBtn>
                <RibBtn onClick={() => updatePreferences({ zoom: 0.85 })}>Ajuster</RibBtn>
                <RibBtn onClick={() => updatePreferences({ zoom: 1 })}>100%</RibBtn>
                <RibBtn
                  onClick={() => {
                    if (!document.fullscreenElement) {
                      void document.documentElement.requestFullscreen?.();
                    } else {
                      void document.exitFullscreen?.();
                    }
                  }}
                >
                  <Maximize2 className="w-3.5 h-3.5" /> Plein écran
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Repères & Thème UI">
                <RibBtn active={preferences.showRulers} onClick={() => updatePreferences({ showRulers: !preferences.showRulers })}>
                  <Ruler className="w-3.5 h-3.5" /> Règles
                </RibBtn>
                <RibBtn active={preferences.showGrid} onClick={() => updatePreferences({ showGrid: !preferences.showGrid })}>
                  <Grid className="w-3.5 h-3.5" /> Grille
                </RibBtn>
                <RibBtn active={preferences.snapToGrid} onClick={() => updatePreferences({ snapToGrid: !preferences.snapToGrid })}>
                  Magnétisme
                </RibBtn>
                <RibBtn active={preferences.showMargins} onClick={() => updatePreferences({ showMargins: !preferences.showMargins })}>
                  Marges
                </RibBtn>
                <RibBtn active={preferences.showSafetyZone} onClick={() => updatePreferences({ showSafetyZone: !preferences.showSafetyZone })}>
                  Sécurité
                </RibBtn>
                <RibBtn active={preferences.showBleed} onClick={() => updatePreferences({ showBleed: !preferences.showBleed })}>
                  Fonds perdus
                </RibBtn>
                <RibBtn
                  onClick={() => updatePreferences({ uiTheme: preferences.uiTheme === 'dark' ? 'light' : 'dark' })}
                >
                  {preferences.uiTheme === 'dark' ? 'Clair' : 'Sombre'}
                </RibBtn>
              </RibbonGroup>
            </>
          )}

          {/* 13. ANIMATION ET PRÉSENTATION */}
          {activeRibbonTab === 'animation' && (
            <>
              <RibbonGroup title="Diaporama">
                <RibBtn onClick={() => setActiveModal('presentation')}>
                  <Play className="w-3.5 h-3.5 text-blue-600" /> Lancer la présentation
                </RibBtn>
              </RibbonGroup>
              <RibbonGroup title="Transition de la page courante">
                {(['none', 'fade', 'slide', 'zoom'] as const).map((tr) => (
                  <RibBtn
                    key={tr}
                    active={(activePage?.meta?.transition ?? 'none') === tr}
                    onClick={() => {
                      mutateDoc((prev) => {
                        const metas = [...prev.pageMetas];
                        while (metas.length <= activePageIndex) {
                          metas.push({ id: `page-${metas.length + 1}`, sectionId: activeSection.id });
                        }
                        metas[activePageIndex] = { ...metas[activePageIndex], transition: tr };
                        return { ...prev, pageMetas: metas };
                      }, `Transition ${tr}`);
                    }}
                  >
                    {tr === 'none' ? 'Aucune' : tr === 'fade' ? 'Fondu' : tr === 'slide' ? 'Glissement' : 'Zoom'}
                  </RibBtn>
                ))}
              </RibbonGroup>
              <RibbonGroup title="Animation de l’objet sélectionné (non exportée en PDF)">
                {(['none', 'fade', 'slide-up', 'slide-left', 'zoom'] as const).map((eff) => (
                  <RibBtn
                    key={eff}
                    disabled={!selectedElement}
                    active={selectedElement?.animation?.effect === eff}
                    onClick={() =>
                      selectedElement &&
                      updateCanvasElement(
                        selectedElement.id,
                        { animation: { effect: eff, order: 1, durationMs: 450 } },
                        `Animation ${eff}`
                      )
                    }
                  >
                    {eff === 'none' ? 'Aucune' : eff}
                  </RibBtn>
                ))}
              </RibbonGroup>
            </>
          )}

          {/* 14. EXPORTATION */}
          {activeRibbonTab === 'exportation' && (
            <>
              <RibbonGroup title="PDF Professionnel">
                <RibBtn
                  onClick={async () => {
                    const bytes = await exportDocumentToPdfBytes(doc, {
                      preset: 'standard',
                      includeCover: true,
                      includeCropMarks: false,
                      includeBleed: false,
                      includeClickableToc: true,
                    });
                    triggerDownload(pdfBytesToBlob(bytes), `${doc.title}.pdf`);
                    showToast('PDF Standard exporté avec sommaire cliquable');
                  }}
                >
                  <FileDown className="w-3.5 h-3.5 text-rose-600" /> PDF Standard
                </RibBtn>
                <RibBtn
                  onClick={async () => {
                    const bytes = await exportDocumentToPdfBytes(doc, {
                      preset: 'print',
                      includeCover: true,
                      includeCropMarks: true,
                      includeBleed: true,
                      includeClickableToc: true,
                    });
                    triggerDownload(pdfBytesToBlob(bytes), `${doc.title}-imprimerie.pdf`);
                    showToast('PDF Imprimerie (fonds perdus + traits de coupe) exporté');
                  }}
                >
                  <Printer className="w-3.5 h-3.5 text-blue-600" /> PDF Imprimeur
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Bureautique & Archive">
                <RibBtn
                  onClick={async () => {
                    const blob = await exportDocumentToDocxBlob(doc);
                    triggerDownload(blob, `${doc.title}.docx`);
                    showToast('Document Word (.docx) exporté');
                  }}
                >
                  Export Word (.docx)
                </RibBtn>
                <RibBtn
                  onClick={async () => {
                    const blob = await exportDocumentToPptxBlob(doc);
                    triggerDownload(blob, `${doc.title}.pptx`);
                    showToast('Présentation PowerPoint (.pptx) exportée');
                  }}
                >
                  Export PowerPoint (.pptx)
                </RibBtn>
                <RibBtn
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
                    triggerDownload(blob, `${doc.title}.bookstudio.json`);
                    showToast('Projet BookStudio sauvegardé en fichier local');
                  }}
                >
                  Projet (.json)
                </RibBtn>
              </RibbonGroup>

              <RibbonGroup title="Options avancées">
                <RibBtn onClick={() => setActiveModal('export')}>Options complètes & Plages d’impression</RibBtn>
              </RibbonGroup>
            </>
          )}
        </div>
      )}
    </div>
  );
};
