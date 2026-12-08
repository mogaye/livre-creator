import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  BookOpenCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  LayoutGrid,
  List,
  ListOrdered,
  Maximize2,
  MousePointer2,
  Palette,
  PenTool,
  Pencil,
  PieChart,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Ruler,
  Scissors,
  Search,
  Sigma,
  SlidersHorizontal,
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
  CustomComponentInstanceData,
  FlowBlock,
  ImageFramePreset,
  PageFormatKey,
  PinnedExternalSlot,
  ShapeKind,
  TablePreset,
  TextAlign,
  TextRun,
  WrapMode,
} from '../../core/model/types';
import { CALLOUT_PRESETS, createId } from '../../core/model/defaults';
import { getModelsForCalloutVariant } from '../../core/editorial/didacticCatalog';
import {
  loadEditorialLibraryState,
  loadPinnedSlotsForCategory,
} from '../../core/storage/editorialLibraryStorage';
import {
  filterEditorialFonts,
  THEMES,
  type FontCategory,
} from '../../core/themes/themes';
import {
  buildSectionFormatPatch,
  computeFitZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  PAGE_FORMAT_GROUPS,
  PAGE_FORMATS,
  QUICK_PAGE_FORMATS,
} from '../../core/layout/units';
import { PAGE_TEMPLATE_PRESETS } from '../../core/templates/templates';
import {
  addChapterToDocument,
  paletteFromTheme,
  updateBookPaletteAndPropagate,
} from '../../core/editorial/editorialTools';
import {
  applyParagraphPatchToElement,
  applyRunPatchToElement,
  applyStyleToElement,
  getFormattingSnapshot,
  resolveActiveTextTarget,
} from '../../core/editorial/formatting';
import { autoFixTypography } from '../../core/preflight/preflightEngine';
import { exportDocumentToPdfBytes, pdfBytesToBlob } from '../../core/export/pdfExporter';
import { exportDocumentToDocxBlob } from '../../core/export/docxExporter';
import { exportDocumentToPptxBlob } from '../../core/export/pptxExporter';
import { exportDocumentToEpubBlob } from '../../core/export/epubExporter';
import { parseCsvRows } from '../../core/import/documentImporter';
import { useBookStudio } from '../../state/useBookStudio';
import { ShapeSvgRenderer } from '../components/ElementRenderers';
import { PageDesignThumbnail } from '../components/PageDesignOverlay';
import { FontSelect } from '../components/FontSelect';
import { GoogleFontBrowser } from '../components/GoogleFontBrowser';
import {
  FOOTER_NUMBER_OPTIONS,
  PAGE_DESIGN_CATEGORIES,
  buildPageDesignConfigFromPreset,
  getAllPageDesignPresets,
  resolveEffectivePageDesign,
  type PageDesignPreset,
} from '../../core/editorial/pageDesigns';
import {
  filterIcons,
  formatIconDisplayName,
  getLucideIconComponent,
  ICON_CATALOG_COUNT,
  ICON_CATEGORIES,
  ICON_COLOR_SWATCHES,
  type IconCategoryId,
  type IconName,
} from '../../core/editorial/iconLibrary';

const SHAPE_GALLERY: { kind: ShapeKind; label: string; group: string }[] = [
  { kind: 'rectangle', label: 'Rectangle', group: 'Simples' },
  { kind: 'square', label: 'Carré', group: 'Simples' },
  { kind: 'rounded-rect', label: 'Rect. arrondi', group: 'Simples' },
  { kind: 'circle', label: 'Cercle', group: 'Simples' },
  { kind: 'ellipse', label: 'Ellipse', group: 'Simples' },
  { kind: 'triangle', label: 'Triangle', group: 'Simples' },
  { kind: 'triangle-down', label: 'Triangle inv.', group: 'Simples' },
  { kind: 'diamond', label: 'Losange', group: 'Simples' },
  { kind: 'trapezoid', label: 'Trapèze', group: 'Simples' },
  { kind: 'parallelogram', label: 'Parallélo.', group: 'Simples' },
  { kind: 'pentagon', label: 'Pentagone', group: 'Simples' },
  { kind: 'hexagon', label: 'Hexagone', group: 'Simples' },
  { kind: 'octagon', label: 'Octogone', group: 'Simples' },
  { kind: 'arrow-right', label: 'Flèche droite', group: 'Communication' },
  { kind: 'arrow-left', label: 'Flèche gauche', group: 'Communication' },
  { kind: 'arrow-double', label: 'Flèche double', group: 'Communication' },
  { kind: 'arrow-curved', label: 'Flèche courbée', group: 'Communication' },
  { kind: 'ribbon', label: 'Ruban', group: 'Communication' },
  { kind: 'badge', label: 'Badge', group: 'Communication' },
  { kind: 'speech-bubble', label: 'Bulle dialogue', group: 'Communication' },
  { kind: 'thought-bubble', label: 'Bulle pensée', group: 'Communication' },
  { kind: 'process-box', label: 'Processus', group: 'Diagrammes' },
  { kind: 'cycle-ring', label: 'Cycle', group: 'Diagrammes' },
  { kind: 'pyramid', label: 'Pyramide', group: 'Diagrammes' },
  { kind: 'timeline-node', label: 'Chronologie', group: 'Diagrammes' },
  { kind: 'star', label: 'Étoile', group: 'Décoratives' },
  { kind: 'heart', label: 'Cœur', group: 'Décoratives' },
  { kind: 'cloud', label: 'Nuage', group: 'Décoratives' },
  { kind: 'lightning', label: 'Éclair', group: 'Décoratives' },
  { kind: 'sun', label: 'Soleil', group: 'Décoratives' },
  { kind: 'moon', label: 'Lune', group: 'Décoratives' },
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

const COLLAPSED_SIDE_SECTIONS_KEY = 'bs-collapsed-side-sections-v1';

function readCollapsedSections(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(COLLAPSED_SIDE_SECTIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const SideSection: React.FC<{
  title: string;
  defaultCollapsed?: boolean;
  badge?: string;
  children: React.ReactNode;
}> = ({ title, defaultCollapsed = false, badge, children }) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    const stored = readCollapsedSections();
    return title in stored ? Boolean(stored[title]) : defaultCollapsed;
  });

  const toggle = () => {
    setCollapsed((prev) => {
      const nextVal = !prev;
      try {
        const cur = readCollapsedSections();
        cur[title] = nextVal;
        localStorage.setItem(COLLAPSED_SIDE_SECTIONS_KEY, JSON.stringify(cur));
      } catch {
        // ignore storage errors
      }
      return nextVal;
    });
  };

  return (
    <div className="space-y-2 pb-2.5 border-b border-[var(--bs-border)] last:border-b-0">
      <button
        type="button"
        aria-expanded={!collapsed}
        onClick={toggle}
        className="w-full flex items-center justify-between gap-1.5 px-1.5 py-1 -mx-1.5 rounded-lg text-left text-[10.5px] font-bold uppercase tracking-wider text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface-alt)]/70 transition"
      >
        <span className="truncate">{title}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {badge && collapsed && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--bs-surface-alt)] border border-[var(--bs-border)] text-[9.5px] font-semibold normal-case tracking-normal text-[var(--bs-muted)]">
              {badge}
            </span>
          )}
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          )}
        </span>
      </button>
      {!collapsed && children}
    </div>
  );
};

const SideBtn: React.FC<{
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ onClick, active, disabled, title, className = '', children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={`min-w-0 overflow-hidden px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition disabled:opacity-35 ${
      active
        ? 'bg-blue-600 text-white shadow-2xs'
        : 'bg-[var(--bs-surface-alt)]/70 hover:bg-[var(--bs-surface-alt)] border border-[var(--bs-border)]/70 text-[var(--bs-text)]'
    } ${className}`}
  >
    {children}
  </button>
);

export const SideToolPanel: React.FC = () => {
  const {
    doc,
    layout,
    bookProfile,
    showAllTools,
    setShowAllTools,
    activePageIndex,
    selectedBlockId,
    setSelectedBlockId,
    selectedElementIds,
    setEditingElementId,
    activeRibbonTab,
    isFocusMode,
    toggleFocusMode,
    activeTool,
    setActiveTool,
    drawColor,
    setDrawColor,
    drawWidthPt,
    setDrawWidthPt,
    preferences,
    updatePreferences,
    mutateDoc,
    updateSectionFormat,
    updateBlock,
    insertBlockAfter,
    addCanvasElement,
    updateCanvasElement,
    updateRunFormattingForBlock,
    applyStyleToBlock,
    copySelectedElements,
    cutSelectedElements,
    pasteElements,
    canPaste,
    duplicateSelectedElements,
    groupSelectedElements,
    ungroupSelectedElements,
    alignSelectedElements,
    reorderElementZ,
    setActiveModal,
    openDidacticModal,
    applyThemeWithScope,
    createManualSnapshot,
    showToast,
  } = useBookStudio();

  const imageUploadRef = useRef<HTMLInputElement | null>(null);
  const csvUploadRef = useRef<HTMLInputElement | null>(null);
  const replaceImgRef = useRef<HTMLInputElement | null>(null);

  const [tableRows, setTableRows] = useState(4);
  const [tableCols, setTableCols] = useState(3);
  const [fontFilter, setFontFilter] = useState('');
  const [fontCategory, setFontCategory] = useState<FontCategory | 'all'>('all');
  const [insertCalloutInline, setInsertCalloutInline] = useState(false);
  const [pinnedSlots, setPinnedSlots] = useState<PinnedExternalSlot[]>(() =>
    loadPinnedSlotsForCategory(doc.category)
  );
  const [showNewChapterForm, setShowNewChapterForm] = useState(false);
  const [newChapterTitle, setNewChapterTitle] = useState('Nouveau Chapitre');
  const [iconSearch, setIconSearch] = useState('');
  const [iconCategory, setIconCategory] = useState<IconCategoryId>('all');
  const [iconColor, setIconColor] = useState('#2E6F40');
  const [iconSizeMm, setIconSizeMm] = useState(10);
  const [iconPage, setIconPage] = useState(0);
  const [themeScope, setThemeScope] = useState<'book' | 'chapter' | 'page' | 'component'>('book');
  const [pageDesignPresets, setPageDesignPresets] = useState<PageDesignPreset[]>(() => getAllPageDesignPresets());
  const [pageDesignSearch, setPageDesignSearch] = useState('');
  const [pageDesignCategory, setPageDesignCategory] = useState<string>('all');
  const [showSideFontBrowser, setShowSideFontBrowser] = useState(false);
  const [designOptionsOpen, setDesignOptionsOpen] = useState(false);
  const [quickFootnoteText, setQuickFootnoteText] = useState('');

  useEffect(() => {
    setPinnedSlots(loadPinnedSlotsForCategory(doc.category));
  }, [doc.category]);

  useEffect(() => {
    const syncPinned = () => setPinnedSlots(loadPinnedSlotsForCategory(doc.category));
    window.addEventListener('bs-editorial-library-changed', syncPinned);
    return () => window.removeEventListener('bs-editorial-library-changed', syncPinned);
  }, [doc.category]);

  useEffect(() => {
    const syncDesigns = () => setPageDesignPresets(getAllPageDesignPresets());
    window.addEventListener('bs-page-designs-changed', syncDesigns);
    return () => window.removeEventListener('bs-page-designs-changed', syncDesigns);
  }, []);

  const filteredPageDesigns = useMemo(() => {
    const q = pageDesignSearch.trim().toLowerCase();
    return pageDesignPresets.filter((p) => {
      if (pageDesignCategory === 'custom' && !p.isCustom) return false;
      if (pageDesignCategory !== 'all' && pageDesignCategory !== 'custom' && p.category !== pageDesignCategory) {
        return false;
      }
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    });
  }, [pageDesignPresets, pageDesignCategory, pageDesignSearch]);

  const ICONS_PER_PAGE = 48;
  const filteredIcons = useMemo(() => filterIcons(iconSearch, iconCategory), [iconSearch, iconCategory]);
  const totalIconPages = Math.max(1, Math.ceil(filteredIcons.length / ICONS_PER_PAGE));
  const safeIconPage = Math.min(iconPage, totalIconPages - 1);
  const visibleIcons = useMemo(
    () => filteredIcons.slice(safeIconPage * ICONS_PER_PAGE, (safeIconPage + 1) * ICONS_PER_PAGE),
    [filteredIcons, safeIconPage]
  );

  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];
  const activePageDesign = resolveEffectivePageDesign(activeSection, activePage?.meta);
  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId);
  const selectedElement = doc.elements.find((e) => e.id === selectedElementIds[0]);

  const textTarget = resolveActiveTextTarget(doc, selectedElementIds, selectedBlockId);
  const fmt = getFormattingSnapshot(doc, textTarget);
  const pageElemCount = activePage?.elements.length ?? 0;
  const pageHasDrawings = doc.elements.some((e) => e.pageIndex === activePageIndex && e.type === 'drawing');

  const sizeOptions = Array.from(
    new Set([8, 9, 10, 10.5, 11, 12, 13, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48, 56, 64, 72, fmt.fontSizePt])
  ).sort((a, b) => a - b);

  const applyRunPatch = (patch: Partial<TextRun>, label = 'Mise en forme texte') => {
    if (textTarget.kind === 'element') {
      const elPatch = applyRunPatchToElement(textTarget.element, patch);
      if (elPatch) updateCanvasElement(textTarget.element.id, elPatch, label);
      return;
    }
    if (textTarget.kind === 'block') {
      updateRunFormattingForBlock(textTarget.block.id, patch);
      return;
    }
    showToast('Sélectionnez d’abord un texte, un titre ou un encadré');
  };

  const applyParagraphPatch = (patch: { align?: TextAlign; lineHeight?: number }, label: string) => {
    if (textTarget.kind === 'element') {
      const elPatch = applyParagraphPatchToElement(textTarget.element, patch);
      if (elPatch) {
        updateCanvasElement(textTarget.element.id, elPatch, label);
      } else {
        showToast('Alignement non applicable à cet objet');
      }
      return;
    }
    if (textTarget.kind === 'block') {
      updateBlock(textTarget.block.id, patch, label);
      return;
    }
    showToast('Sélectionnez d’abord un paragraphe ou une zone de texte');
  };

  const insertShape = (kind: ShapeKind, label: string) => {
    const pageId = activePage?.id ?? `page-${activePageIndex + 1}`;
    const el: CanvasElement = {
      id: createId('shp'),
      pageIndex: activePageIndex,
      pageId,
      type: 'shape',
      layerName: label,
      xMm: 35 + (pageElemCount % 4) * 8,
      yMm: 50 + (pageElemCount % 5) * 14,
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

  const insertIconElement = (name: IconName) => {
    const pageId = activePage?.id ?? `page-${activePageIndex + 1}`;
    const size = Math.max(4, Math.min(80, iconSizeMm));
    const displayName = formatIconDisplayName(name);
    const el: CanvasElement = {
      id: createId('ico'),
      pageIndex: activePageIndex,
      pageId,
      type: 'icon',
      layerName: `Icône ${displayName}`,
      xMm: 24 + (pageElemCount % 6) * 14,
      yMm: 40 + Math.floor(pageElemCount / 6) * 14,
      widthMm: size,
      heightMm: size,
      rotationDeg: 0,
      zIndex: doc.elements.length + 1,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'in-front',
      anchorType: 'page',
      fillColor: 'transparent',
      strokeColor: 'transparent',
      strokeWidthPt: 0,
      borderRadiusMm: 0,
      iconData: {
        name,
        color: iconColor,
        strokeWidth: 2,
      },
    };
    addCanvasElement(el, `Insertion icône ${displayName}`);
  };

  const insertPinnedSlotElement = (slot: PinnedExternalSlot) => {
    if (slot.customComponentId) {
      const lib = loadEditorialLibraryState();
      const customComp = lib.customComponents.find((c) => c.id === slot.customComponentId);
      if (customComp) {
        const titleLabel = slot.label || customComp.name;
        const accent = slot.accentColor || customComp.accentColor || '#4F46E5';
        const instanceData: CustomComponentInstanceData = {
          definitionId: customComp.id,
          name: titleLabel,
          bgColor: customComp.bgColor,
          borderColor: customComp.borderColor,
          borderWidthPx: slot.borderless ? 0 : customComp.borderWidthPx,
          borderRadiusPx: customComp.borderRadiusPx,
          accentColor: accent,
          elements: customComp.elements.map((el) => ({ ...el })),
          fieldValues: {},
        };

        if (insertCalloutInline) {
          insertBlockAfter(
            selectedBlock?.id ?? null,
            {
              id: createId('blk'),
              sectionId: activeSection.id,
              chapterId: selectedBlock?.chapterId,
              type: 'callout',
              styleId: 'callout',
              runs: [{ text: titleLabel }],
              callout: {
                variant: 'memo',
                title: titleLabel,
                color: accent,
                stylePreset: slot.stylePreset,
                fontSizePt: 10,
                borderless: slot.borderless,
                componentId: customComp.id,
                familyId: customComp.familyId,
                customComponentData: instanceData,
                styleOverrides: { primaryColor: accent, ...slot.styleOverrides },
              },
            },
            `Bloc ${titleLabel}`
          );
          return;
        }
        const newId = createId('cmp');
        addCanvasElement(
          {
            id: newId,
            pageIndex: activePageIndex,
            pageId: activePage?.id ?? 'page-1',
            type: 'custom-component',
            layerName: titleLabel,
            xMm: 24 + (pageElemCount % 3) * 6,
            yMm: 45 + (pageElemCount % 5) * 18,
            widthMm: Math.max(40, Math.min(180, customComp.widthMm || 140)),
            heightMm: Math.max(20, Math.min(200, customComp.heightMm || 52)),
            rotationDeg: 0,
            zIndex: doc.elements.length + 1,
            opacity: 1,
            locked: false,
            visible: true,
            wrapMode: 'top-bottom',
            anchorType: 'page',
            customComponentData: instanceData,
          },
          `Création ${titleLabel}`
        );
        return;
      }
    }

    const variant = slot.variant;
    const preset = CALLOUT_PRESETS[variant] ?? CALLOUT_PRESETS.retenir;
    const customLabel = slot.label || (!showAllTools && bookProfile.calloutLabelOverrides[variant]) || preset.label;
    const firstModel = getModelsForCalloutVariant(variant, customLabel)[0];
    const starterStyle = slot.stylePreset || firstModel?.stylePreset || 'accent-left';
    const accent = slot.accentColor || preset.defaultColor;
    const borderless = slot.borderless ?? true;

    if (insertCalloutInline) {
      insertBlockAfter(
        selectedBlock?.id ?? null,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock?.chapterId,
          type: 'callout',
          styleId: 'callout',
          runs: [{ text: '' }],
          callout: {
            variant,
            title: customLabel,
            color: accent,
            stylePreset: starterStyle,
            fontSizePt: 10,
            borderless,
            componentId: slot.componentId,
            styleOverrides: slot.styleOverrides,
          },
        },
        `Bloc ${customLabel}`
      );
      return;
    }
    const newId = createId('cal');
    addCanvasElement(
      {
        id: newId,
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'callout',
        layerName: customLabel,
        xMm: 24 + (pageElemCount % 3) * 6,
        yMm: 45 + (pageElemCount % 5) * 18,
        widthMm: 155,
        heightMm: 36,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        strokeColor: borderless ? 'transparent' : accent,
        strokeWidthPt: borderless ? 0 : 1.5,
        calloutData: {
          variant,
          title: customLabel,
          runs: [{ text: '' }],
          color: accent,
          stylePreset: starterStyle,
          fontSizePt: 10,
          componentId: slot.componentId,
          styleOverrides: slot.styleOverrides,
        },
      },
      `Encadré libre ${customLabel}`
    );
    setEditingElementId(newId);
  };

  const insertFreeTextBox = (transparentBg = false) => {
    const newId = createId('txt');
    addCanvasElement(
      {
        id: newId,
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'text',
        layerName: transparentBg ? 'Zone de texte sans contour' : 'Zone de texte libre',
        xMm: 30 + (pageElemCount % 4) * 6,
        yMm: 50 + (pageElemCount % 5) * 14,
        widthMm: 95,
        heightMm: 30,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'in-front',
        anchorType: 'page',
        fillColor: transparentBg ? 'transparent' : '#FFFFFF',
        strokeColor: 'transparent',
        strokeWidthPt: 0,
        borderRadiusMm: transparentBg ? 0 : 2,
        textData: {
          runs: [{ text: '' }],
          align: 'left',
          verticalAlign: 'top',
          paddingMm: transparentBg ? 1.5 : 3,
          lineHeight: 1.4,
        },
      },
      transparentBg ? 'Zone de texte sans contour' : 'Zone de texte libre'
    );
    setEditingElementId(newId);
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
          { imageData: { ...selectedElement.imageData!, src, alt: file.name } },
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

  const visibleQuickStyles = showAllTools
    ? (['heading-1', 'heading-2', 'heading-3', 'body', 'quote', 'note'] as const)
    : bookProfile.quickStyleIds;
  const visibleCallouts = showAllTools
    ? (Object.keys(CALLOUT_PRESETS) as CalloutVariant[])
    : bookProfile.calloutVariants;
  const visibleTemplates = showAllTools
    ? PAGE_TEMPLATE_PRESETS
    : PAGE_TEMPLATE_PRESETS.filter((p) => bookProfile.pageTemplateIds.includes(p.id));
  const blkCfg = bookProfile.insertionBlocks;

  return (
    <div className="space-y-3.5 text-xs">
      <input ref={imageUploadRef} type="file" accept="image/*" onChange={(e) => handleImageFileSelected(e, false)} className="hidden" />
      <input ref={replaceImgRef} type="file" accept="image/*" onChange={(e) => handleImageFileSelected(e, true)} className="hidden" />
      <input ref={csvUploadRef} type="file" accept=".csv,.txt" onChange={handleCsvTableImport} className="hidden" />

      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--bs-border)]">
        <span className="text-[10.5px] font-medium text-[var(--bs-muted)] truncate">
          {showAllTools ? 'Mode complet' : bookProfile.workspaceLabel}
        </span>
        <button
          type="button"
          aria-label="Basculer tous les outils du ruban"
          onClick={() => setShowAllTools(!showAllTools)}
          title={
            showAllTools
              ? `Revenir à l’interface adaptée (${bookProfile.workspaceLabel})`
              : 'Afficher tous les onglets complets pour tous types de livres'
          }
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold whitespace-nowrap shrink-0 transition ${
            showAllTools
              ? 'bg-blue-600 text-white'
              : 'bg-[var(--bs-surface-alt)] border border-[var(--bs-border)] text-[var(--bs-text)] hover:border-blue-500'
          }`}
        >
          <SlidersHorizontal className="w-3 h-3 shrink-0" />
          <span>{showAllTools ? 'Interface adaptée' : 'Tous les outils'}</span>
        </button>
      </div>

      {/* 1. ACCUEIL */}
      {activeRibbonTab === 'accueil' && (
        <>
          <SideSection title="Zones de texte & Contours">
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn onClick={() => insertFreeTextBox(false)} title="Insérer une zone de texte libre sans contour">
                <Square className="w-3.5 h-3.5" /> Zone texte
              </SideBtn>
              <SideBtn onClick={() => insertFreeTextBox(true)} title="Insérer une zone de texte sans bordure ni fond">
                <Type className="w-3.5 h-3.5" /> Sans contour
              </SideBtn>
              <SideBtn
                active={activeTool === 'text'}
                onClick={() => {
                  const next = activeTool === 'text' ? 'select' : 'text';
                  setActiveTool(next);
                  if (next === 'text') showToast('Cliquez sur la page pour placer votre zone de texte');
                }}
              >
                <MousePointer2 className="w-3.5 h-3.5" /> Poser au clic
              </SideBtn>
              <SideBtn
                disabled={!selectedElement}
                onClick={() => {
                  if (!selectedElement) return;
                  const noBorder =
                    selectedElement.strokeColor === 'transparent' ||
                    selectedElement.strokeWidthPt === 0 ||
                    (selectedElement.type === 'callout' &&
                      !selectedElement.strokeColor &&
                      selectedElement.strokeWidthPt === undefined);
                  const defaultStroke =
                    selectedElement.type === 'callout'
                      ? selectedElement.calloutData?.color || '#2563EB'
                      : '#2563EB';
                  updateCanvasElement(
                    selectedElement.id,
                    noBorder
                      ? { strokeColor: defaultStroke, strokeWidthPt: 1.5 }
                      : { strokeColor: 'transparent', strokeWidthPt: 0 },
                    noBorder ? 'Remettre contour' : 'Retirer contour'
                  );
                }}
                title="Retirer ou remettre le contour de l’élément sélectionné"
              >
                <Eraser className="w-3.5 h-3.5" />{' '}
                {selectedElement &&
                (selectedElement.strokeColor === 'transparent' ||
                  selectedElement.strokeWidthPt === 0 ||
                  (selectedElement.type === 'callout' &&
                    !selectedElement.strokeColor &&
                    selectedElement.strokeWidthPt === undefined))
                  ? 'Remettre contour'
                  : 'Retirer contour'}
              </SideBtn>
            </div>
          </SideSection>

          <SideSection title="Presse-papiers" defaultCollapsed badge="4">
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn onClick={copySelectedElements} disabled={selectedElementIds.length === 0}>
                <Copy className="w-3.5 h-3.5" /> Copier
              </SideBtn>
              <SideBtn onClick={duplicateSelectedElements} disabled={selectedElementIds.length === 0}>
                Dupliquer
              </SideBtn>
              <SideBtn onClick={cutSelectedElements} disabled={selectedElementIds.length === 0}>
                <Scissors className="w-3.5 h-3.5" /> Couper
              </SideBtn>
              <SideBtn onClick={pasteElements} disabled={!canPaste} title={canPaste ? 'Coller sur cette page' : 'Copiez d’abord un objet'}>
                <FileText className="w-3.5 h-3.5" /> Coller
              </SideBtn>
            </div>
          </SideSection>

          <SideSection title="Police & Typographie">
            <div className="space-y-1.5">
              {!fmt.canFormatRuns && (
                <div className="text-[10.5px] text-[var(--bs-muted)] bg-[var(--bs-surface-alt)]/60 rounded-md px-2 py-1">
                  Cliquez un paragraphe ou insérez une zone de texte pour mettre en forme.
                </div>
              )}
              <div className="flex gap-1">
                <input
                  type="text"
                  placeholder="Filtrer une police…"
                  value={fontFilter}
                  onChange={(e) => setFontFilter(e.target.value)}
                  aria-label="Filtrer une police"
                  className="flex-1 min-w-0 text-xs px-2.5 py-1.5 bs-input"
                />
                <select
                  aria-label="Catégorie de police"
                  value={fontCategory}
                  onChange={(e) => setFontCategory(e.target.value as FontCategory | 'all')}
                  className="text-[11px] px-1.5 py-1.5 bs-select"
                >
                  <option value="all">Toutes</option>
                  <option value="serif">Serif</option>
                  <option value="sans-serif">Sans-serif</option>
                  <option value="display">Display</option>
                  <option value="handwriting">Manuscrite</option>
                  <option value="monospace">Monospace</option>
                </select>
              </div>
              <div className="flex gap-1.5">
                <FontSelect
                  ariaLabel="Police du texte sélectionné"
                  value={fmt.fontFamily}
                  query={fontFilter}
                  category={fontCategory}
                  onChange={(nextFont) => applyRunPatch({ fontFamily: nextFont }, 'Police')}
                  className="flex-1 min-w-0 text-xs px-2 py-1.5 bs-select"
                />
                <select
                  aria-label="Taille de police"
                  value={fmt.fontSizePt}
                  disabled={!fmt.canFormatRuns}
                  onChange={(e) => applyRunPatch({ fontSizePt: Number(e.target.value) }, 'Taille de police')}
                  className="w-18 text-xs px-1.5 py-1.5 bs-select disabled:opacity-45"
                >
                  {sizeOptions.map((s) => (
                    <option key={s} value={s}>
                      {s} pt
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setShowSideFontBrowser((v) => !v)}
                className="w-full py-1 px-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 text-[10.5px] font-medium text-blue-600 bg-[var(--bs-surface)] flex items-center justify-center gap-1 transition"
              >
                <Type className="w-3 h-3" />
                {showSideFontBrowser
                  ? 'Masquer l’aperçu Google Fonts'
                  : 'Parcourir & prévisualiser Google Fonts'}
              </button>
              {showSideFontBrowser && (
                <GoogleFontBrowser
                  compact
                  value={fmt.fontFamily}
                  onSelect={(nextFont) => applyRunPatch({ fontFamily: nextFont }, 'Police')}
                />
              )}
              {(fontFilter || fontCategory !== 'all') && (
                <div className="text-[10px] text-[var(--bs-muted)] flex items-center justify-between px-0.5">
                  <span>{filterEditorialFonts(fontFilter, fontCategory).length} police(s) affichée(s)</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFontFilter('');
                      setFontCategory('all');
                    }}
                    className="text-blue-600 hover:underline font-medium"
                  >
                    Réinitialiser
                  </button>
                </div>
              )}
              <div className="flex flex-wrap gap-1">
                <SideBtn active={fmt.bold} disabled={!fmt.canFormatRuns} onClick={() => applyRunPatch({ bold: !fmt.bold }, 'Gras')} title="Gras">
                  <Bold className="w-3.5 h-3.5" />
                </SideBtn>
                <SideBtn active={fmt.italic} disabled={!fmt.canFormatRuns} onClick={() => applyRunPatch({ italic: !fmt.italic }, 'Italique')} title="Italique">
                  <Italic className="w-3.5 h-3.5" />
                </SideBtn>
                <SideBtn active={fmt.underline} disabled={!fmt.canFormatRuns} onClick={() => applyRunPatch({ underline: !fmt.underline }, 'Souligné')} title="Souligné">
                  <Underline className="w-3.5 h-3.5" />
                </SideBtn>
                <SideBtn active={fmt.strike} disabled={!fmt.canFormatRuns} onClick={() => applyRunPatch({ strike: !fmt.strike }, 'Barré')} title="Barré">
                  <Strikethrough className="w-3.5 h-3.5" />
                </SideBtn>
                <SideBtn active={fmt.sup} disabled={!fmt.canFormatRuns} onClick={() => applyRunPatch({ sup: !fmt.sup, sub: false }, 'Exposant')} title="Exposant">
                  <Superscript className="w-3.5 h-3.5" />
                </SideBtn>
                <SideBtn active={fmt.sub} disabled={!fmt.canFormatRuns} onClick={() => applyRunPatch({ sub: !fmt.sub, sup: false }, 'Indice')} title="Indice">
                  <Subscript className="w-3.5 h-3.5" />
                </SideBtn>
                <SideBtn
                  active={fmt.textCase === 'upper'}
                  disabled={!fmt.canFormatRuns}
                  onClick={() => applyRunPatch({ textCase: fmt.textCase === 'upper' ? 'none' : 'upper' }, 'Majuscules')}
                  title="Tout en majuscules"
                >
                  AA
                </SideBtn>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-1.5 text-[11px]">
                  <span>Couleur</span>
                  <input
                    type="color"
                    disabled={!fmt.canFormatRuns}
                    value={fmt.color || '#0F172A'}
                    onChange={(e) => applyRunPatch({ color: e.target.value }, 'Couleur du texte')}
                    className="w-6 h-6 cursor-pointer border-0 bg-transparent disabled:opacity-40"
                  />
                </label>
                <div className="flex items-center gap-1 text-[11px]">
                  <label className="flex items-center gap-1 cursor-pointer" title="Surligner le texte">
                    <Highlighter className="w-3.5 h-3.5" />
                    <input
                      type="color"
                      disabled={!fmt.canFormatRuns}
                      value={fmt.bgColor || '#FEF08A'}
                      onChange={(e) => applyRunPatch({ bgColor: e.target.value }, 'Surlignage')}
                      className="w-6 h-6 cursor-pointer border-0 bg-transparent disabled:opacity-40"
                    />
                  </label>
                  {fmt.bgColor && fmt.canFormatRuns && (
                    <button
                      type="button"
                      onClick={() => applyRunPatch({ bgColor: undefined }, 'Retirer surlignage')}
                      title="Effacer le surlignage"
                      className="px-1 py-0.5 rounded text-[10px] border border-[var(--bs-border)] hover:border-rose-500 text-[var(--bs-muted)] hover:text-rose-600"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>
          </SideSection>

          <SideSection title="Paragraphe & Listes">
            <div className="flex flex-wrap gap-1">
              <SideBtn
                active={fmt.canFormatParagraphAlign && fmt.align === 'left'}
                disabled={!fmt.canFormatParagraphAlign}
                onClick={() => applyParagraphPatch({ align: 'left' }, 'Aligner à gauche')}
                title="Aligner à gauche"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </SideBtn>
              <SideBtn
                active={fmt.canFormatParagraphAlign && fmt.align === 'center'}
                disabled={!fmt.canFormatParagraphAlign}
                onClick={() => applyParagraphPatch({ align: 'center' }, 'Centrer')}
                title="Centrer"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </SideBtn>
              <SideBtn
                active={fmt.canFormatParagraphAlign && fmt.align === 'right'}
                disabled={!fmt.canFormatParagraphAlign}
                onClick={() => applyParagraphPatch({ align: 'right' }, 'Aligner à droite')}
                title="Aligner à droite"
              >
                <AlignRight className="w-3.5 h-3.5" />
              </SideBtn>
              <SideBtn
                active={fmt.canFormatParagraphAlign && fmt.align === 'justify'}
                disabled={!fmt.canFormatParagraphAlign}
                onClick={() => applyParagraphPatch({ align: 'justify' }, 'Justifier')}
                title="Justifier"
              >
                <AlignJustify className="w-3.5 h-3.5" />
              </SideBtn>
              <SideBtn
                active={fmt.isListItem && fmt.listType === 'bullet'}
                disabled={!fmt.canFormatFlowStructure}
                title="Liste à puces (paragraphe du flux)"
                onClick={() =>
                  textTarget.kind === 'block' &&
                  updateBlock(
                    textTarget.block.id,
                    { type: textTarget.block.type === 'list-item' && textTarget.block.listType === 'bullet' ? 'paragraph' : 'list-item', listType: 'bullet' },
                    'Puces'
                  )
                }
              >
                <List className="w-3.5 h-3.5" />
              </SideBtn>
              <SideBtn
                active={fmt.isListItem && fmt.listType === 'decimal'}
                disabled={!fmt.canFormatFlowStructure}
                title="Liste numérotée 1. 2. 3."
                onClick={() =>
                  textTarget.kind === 'block' &&
                  updateBlock(
                    textTarget.block.id,
                    { type: textTarget.block.type === 'list-item' && textTarget.block.listType === 'decimal' ? 'paragraph' : 'list-item', listType: 'decimal' },
                    'Numéros'
                  )
                }
              >
                <ListOrdered className="w-3.5 h-3.5" />
              </SideBtn>
              {(
                [
                  ['alpha-lower', 'a.', 'Liste alphabétique minuscule'],
                  ['alpha-upper', 'A.', 'Liste alphabétique majuscule'],
                  ['roman-upper', 'I.', 'Liste en chiffres romains'],
                ] as const
              ).map(([lt, lbl, tip]) => (
                <SideBtn
                  key={lt}
                  active={fmt.isListItem && fmt.listType === lt}
                  disabled={!fmt.canFormatFlowStructure}
                  title={tip}
                  onClick={() =>
                    textTarget.kind === 'block' &&
                    updateBlock(
                      textTarget.block.id,
                      {
                        type: textTarget.block.type === 'list-item' && textTarget.block.listType === lt ? 'paragraph' : 'list-item',
                        listType: lt,
                      },
                      `Liste ${lbl}`
                    )
                  }
                >
                  <span className="text-[11px] font-bold">{lbl}</span>
                </SideBtn>
              ))}
              <SideBtn
                active={fmt.canFormatFlowStructure && fmt.firstLineIndentMm > 0}
                disabled={!fmt.canFormatFlowStructure}
                title="Retrait première ligne (paragraphe du flux)"
                onClick={() =>
                  textTarget.kind === 'block' &&
                  updateBlock(textTarget.block.id, { firstLineIndentMm: (textTarget.block.firstLineIndentMm ?? 0) > 0 ? 0 : 6 }, 'Retrait')
                }
              >
                <Indent className="w-3.5 h-3.5" />
              </SideBtn>
              <select
                aria-label="Interligne"
                disabled={!fmt.canFormatParagraphAlign}
                value={fmt.lineHeight}
                onChange={(e) => applyParagraphPatch({ lineHeight: Number(e.target.value) }, 'Interligne')}
                className="text-xs px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] disabled:opacity-45"
              >
                <option value={1}>1.0</option>
                <option value={1.15}>1.15</option>
                <option value={1.4}>1.4</option>
                <option value={1.45}>1.45</option>
                <option value={1.5}>1.5</option>
                <option value={2}>2.0</option>
              </select>
            </div>
          </SideSection>

          <SideSection title="Styles rapides" defaultCollapsed>
            <div className="grid grid-cols-2 gap-1.5">
              {visibleQuickStyles.map((sid) => {
                const st = doc.styles[sid];
                if (!st) return null;
                const customStyleLabel =
                  (!showAllTools && bookProfile.quickStyleLabels[sid]) ||
                  `${st.name.split(' ')[0]} ${st.role.startsWith('heading') ? st.role.slice(-1) : ''}`.trim();
                return (
                  <SideBtn
                    key={sid}
                    active={fmt.styleId === sid}
                    onClick={() => {
                      if (textTarget.kind === 'element') {
                        const patch = applyStyleToElement(textTarget.element, st);
                        if (patch) updateCanvasElement(textTarget.element.id, patch, `Style ${st.name}`);
                      } else if (textTarget.kind === 'block') {
                        applyStyleToBlock(textTarget.block.id, st);
                      } else {
                        const lvl = st.role.startsWith('heading') ? (Number(st.role.slice(-1)) as 1 | 2 | 3) : undefined;
                        insertBlockAfter(
                          null,
                          {
                            id: createId('blk'),
                            sectionId: activeSection.id,
                            type: lvl ? 'heading' : 'paragraph',
                            level: lvl,
                            styleId: st.id,
                            runs: [{ text: lvl ? `Nouveau ${st.name}` : 'Nouveau paragraphe…' }],
                          },
                          st.name
                        );
                      }
                    }}
                  >
                    <span className="truncate">{customStyleLabel}</span>
                  </SideBtn>
                );
              })}
            </div>
          </SideSection>

          {!showAllTools && blkCfg.showLiteraryInserts && (
            <SideSection title="Écriture littéraire">
              <div className="grid grid-cols-2 gap-1.5">
                <SideBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      {
                        id: createId('blk'),
                        sectionId: activeSection.id,
                        chapterId: selectedBlock?.chapterId,
                        type: 'paragraph',
                        styleId: 'body',
                        align: 'center',
                        runs: [{ text: '* * *' }],
                      },
                      'Séparation de scène'
                    )
                  }
                >
                  Séparation (* * *)
                </SideBtn>
                <SideBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      {
                        id: createId('blk'),
                        sectionId: activeSection.id,
                        chapterId: selectedBlock?.chapterId,
                        type: 'paragraph',
                        styleId: 'quote',
                        runs: [{ text: '« Citation ou épigraphe… »', italic: true }],
                      },
                      'Citation / Épigraphe'
                    )
                  }
                >
                  Épigraphe
                </SideBtn>
              </div>
            </SideSection>
          )}

          {!showAllTools && blkCfg.showColumnToggle && (
            <SideSection title="Colonnes rédaction" defaultCollapsed>
              <div className="grid grid-cols-3 gap-1.5">
                {([1, 2, 3] as const).map((cols) => (
                  <SideBtn
                    key={cols}
                    active={activeSection.columns === cols}
                    onClick={() => updateSection({ columns: cols }, `${cols} colonne(s)`)}
                    className="justify-center"
                  >
                    {cols} col
                  </SideBtn>
                ))}
              </div>
            </SideSection>
          )}

          {!showAllTools && blkCfg.showSlideLauncher && (
            <SideSection title="Diaporama">
              <SideBtn className="w-full justify-center" onClick={() => setActiveModal('presentation')}>
                <Play className="w-3.5 h-3.5 text-rose-600" /> Lancer le diaporama
              </SideBtn>
            </SideSection>
          )}

          <SideSection title="Édition & Assistance">
            <div className="space-y-1.5">
              <SideBtn className="w-full justify-start" onClick={() => setActiveModal('find-replace')}>
                <Search className="w-3.5 h-3.5" /> Rechercher et remplacer
              </SideBtn>
              <div className="grid grid-cols-2 gap-1.5">
                <SideBtn onClick={() => setActiveModal('ai-assistant')} title="Assistant IA Éditorial & Graphique">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600 shrink-0" /> Assistant IA
                </SideBtn>
                <SideBtn onClick={() => setActiveModal('preflight')} title="Révision & Contrôle qualité prépresse">
                  <BookOpenCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Prépresse
                </SideBtn>
              </div>
            </div>
          </SideSection>
        </>
      )}

      {/* 2. INSERTION */}
      {activeRibbonTab === 'insertion' && (
        <>
          <SideSection title="Modèles Design de Page">
            <div className="space-y-2">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveModal('page-design-studio')}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-2xs transition"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Créer / Studio</span>
                </button>
                {activePageDesign && (
                  <button
                    type="button"
                    onClick={() => {
                      mutateDoc(
                        (prev) => {
                          if (prev.pageMetas[activePageIndex]?.pageDesignOverride) {
                            const metas = [...prev.pageMetas];
                            const rest = { ...metas[activePageIndex] };
                            delete rest.pageDesignOverride;
                            metas[activePageIndex] = rest;
                            return { ...prev, pageMetas: metas };
                          }
                          return {
                            ...prev,
                            sections: prev.sections.map((s) => {
                              if (s.id !== activeSection.id) return s;
                              const next = { ...s };
                              delete next.pageDesign;
                              return next;
                            }),
                          };
                        },
                        'Retirer modèle design de page'
                      );
                      showToast('Modèle design retiré');
                    }}
                    title="Retirer le design de page actif"
                    className="px-2 py-1.5 rounded-lg border border-[var(--bs-border)] text-[10.5px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition shrink-0"
                  >
                    Retirer
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="search"
                  aria-label="Rechercher un modèle design de page"
                  value={pageDesignSearch}
                  onChange={(e) => setPageDesignSearch(e.target.value)}
                  placeholder="Filtrer…"
                  className="w-full px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px] outline-none focus:border-blue-500"
                />
                <select
                  aria-label="Catégorie de modèles design"
                  value={pageDesignCategory}
                  onChange={(e) => setPageDesignCategory(e.target.value)}
                  className="w-full px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px] outline-none"
                >
                  {PAGE_DESIGN_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.id === 'all' ? 'Tous' : cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div
                aria-label="Galerie des modèles design de page"
                className="grid grid-cols-3 gap-1.5 max-h-40 overflow-y-auto p-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/40"
              >
                {filteredPageDesigns.map((preset) => {
                  const isActive = activePageDesign?.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={`${preset.name} — ${preset.description}`}
                      onClick={() => {
                        const cfg = buildPageDesignConfigFromPreset(preset);
                        mutateDoc(
                          (prev) => {
                            const metas = prev.pageMetas.map((m, idx) => {
                              if (!m || idx !== activePageIndex || !m.pageDesignOverride) return m;
                              const rest = { ...m };
                              delete rest.pageDesignOverride;
                              return rest;
                            });
                            return {
                              ...prev,
                              pageMetas: metas,
                              sections: prev.sections.map((s) =>
                                s.id === activeSection.id ? { ...s, pageDesign: cfg } : s
                              ),
                            };
                          },
                          `Design page : ${preset.name}`
                        );
                        showToast(`Design « ${preset.name} » appliqué`);
                      }}
                      className={`p-1 rounded-lg border text-left transition flex flex-col gap-1 ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-blue-500'
                          : 'border-transparent hover:border-blue-400 bg-[var(--bs-surface)]'
                      }`}
                    >
                      <PageDesignThumbnail
                        preset={preset}
                        headerPreview={preset.headerText.includes('{chapter}') ? 'CHAP. 1' : 'TITRE'}
                        pageNumber="1"
                      />
                      <span className="text-[9.5px] font-medium truncate w-full leading-tight">
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Édition rapide du haut modifiable et du bas numéroté */}
              {activePageDesign && (() => {
                const patchActivePageDesign = (
                  patch: Partial<typeof activePageDesign>,
                  label: string
                ) => {
                  mutateDoc(
                    (prev) => {
                      const hasOverride = Boolean(prev.pageMetas[activePageIndex]?.pageDesignOverride);
                      if (hasOverride) {
                        const metas = [...prev.pageMetas];
                        const cur = metas[activePageIndex];
                        if (cur?.pageDesignOverride) {
                          metas[activePageIndex] = {
                            ...cur,
                            pageDesignOverride: {
                              ...cur.pageDesignOverride,
                              ...patch,
                            },
                          };
                        }
                        return { ...prev, pageMetas: metas };
                      }
                      return {
                        ...prev,
                        sections: prev.sections.map((s) =>
                          s.id === activeSection.id && s.pageDesign
                            ? { ...s, pageDesign: { ...s.pageDesign, ...patch } }
                            : s
                        ),
                      };
                    },
                    label
                  );
                };
                return (
                <div className="p-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/70 space-y-1.5 text-[11px]">
                  <label className="block">
                    <span className="text-[10px] font-semibold text-[var(--bs-muted)]">
                      Texte du haut (modifiable)
                    </span>
                    <input
                      aria-label="Texte du haut du modèle design"
                      value={activePageDesign.headerText}
                      onChange={(e) => patchActivePageDesign({ headerText: e.target.value }, 'Modifier texte du haut')}
                      placeholder="{chapterTitle} ou texte libre"
                      className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px] outline-none focus:border-blue-500"
                    />
                  </label>
                  <button
                    type="button"
                    aria-expanded={designOptionsOpen}
                    onClick={() => setDesignOptionsOpen((v) => !v)}
                    className="w-full flex items-center justify-between gap-1.5 pt-0.5 text-[10px] font-semibold text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
                  >
                    <span>Couleurs, variables &amp; bas de page</span>
                    {designOptionsOpen ? (
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    )}
                  </button>
                  {designOptionsOpen && (
                    <div className="space-y-1.5 pt-1 border-t border-[var(--bs-border)]/70">
                      <div className="flex flex-wrap gap-1">
                        {[
                          ['Chapitre', '{chapterTitle}'],
                          ['CHAP. N°', 'CHAPITRE {chapter}'],
                          ['Livre', '{bookTitle}'],
                        ].map(([lbl, tok]) => (
                          <button
                            key={tok}
                            type="button"
                            onClick={() => patchActivePageDesign({ headerText: tok }, 'Variable en-tête design')}
                            className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[9.5px] hover:border-blue-500"
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <label className="flex items-center gap-1">
                          <span className="text-[10px] text-[var(--bs-muted)]">Couleurs</span>
                          <input
                            type="color"
                            aria-label="Couleur principale du design"
                            value={activePageDesign.primaryColor}
                            onChange={(e) => patchActivePageDesign({ primaryColor: e.target.value }, 'Couleur design')}
                            className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                          />
                          <input
                            type="color"
                            aria-label="Couleur secondaire du design"
                            value={activePageDesign.secondaryColor}
                            onChange={(e) => patchActivePageDesign({ secondaryColor: e.target.value }, 'Couleur secondaire design')}
                            className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                        <select
                          aria-label="Style du numéro de page en bas"
                          value={activePageDesign.footerNumberStyle}
                          onChange={(e) =>
                            patchActivePageDesign(
                              {
                                footerNumberStyle: e.target.value as typeof activePageDesign.footerNumberStyle,
                                showPageNumber: true,
                              },
                              'Style numéro de page'
                            )
                          }
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[10px]"
                        >
                          {FOOTER_NUMBER_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              Bas : {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
                );
              })()}
            </div>
          </SideSection>

          <SideSection title="Pages & Flux" defaultCollapsed badge="4">
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn
                onClick={() =>
                  insertBlockAfter(
                    selectedBlock?.id ?? null,
                    { id: createId('brk'), sectionId: activeSection.id, type: 'page-break', styleId: 'body', runs: [], breakKind: 'page' },
                    'Saut de page'
                  )
                }
              >
                <FilePlus className="w-3.5 h-3.5" /> Saut de page
              </SideBtn>
              <SideBtn
                onClick={() =>
                  insertBlockAfter(
                    selectedBlock?.id ?? null,
                    { id: createId('brk'), sectionId: activeSection.id, type: 'column-break', styleId: 'body', runs: [], breakKind: 'column' },
                    'Saut de colonne'
                  )
                }
              >
                <Columns className="w-3.5 h-3.5" /> Saut colonne
              </SideBtn>
              <SideBtn
                onClick={() =>
                  insertBlockAfter(
                    selectedBlock?.id ?? null,
                    { id: createId('brk'), sectionId: activeSection.id, type: 'section-break', styleId: 'body', runs: [], breakKind: 'section-next' },
                    'Saut de section'
                  )
                }
              >
                <FileText className="w-3.5 h-3.5" /> Saut section
              </SideBtn>
              <SideBtn
                onClick={() =>
                  insertBlockAfter(
                    selectedBlock?.id ?? null,
                    { id: createId('blk'), sectionId: activeSection.id, chapterId: selectedBlock?.chapterId, type: 'paragraph', styleId: 'body', runs: [{ text: 'Nouveau paragraphe de texte…' }] },
                    'Nouveau paragraphe'
                  )
                }
              >
                <Type className="w-3.5 h-3.5" /> Paragraphe
              </SideBtn>
            </div>
          </SideSection>

          {(showAllTools ||
            blkCfg.showFreeText ||
            blkCfg.showImage ||
            blkCfg.showTable ||
            blkCfg.showChart ||
            blkCfg.showEquation ||
            blkCfg.showIsbn ||
            blkCfg.showSlideLauncher) && (
            <SideSection title="Blocs libres & Médias">
              <div className="grid grid-cols-2 gap-1.5">
                {(showAllTools || blkCfg.showFreeText) && (
                  <>
                    <SideBtn onClick={() => insertFreeTextBox(false)}>
                      <Square className="w-3.5 h-3.5" /> Zone de texte
                    </SideBtn>
                    <SideBtn onClick={() => insertFreeTextBox(true)}>
                      <Type className="w-3.5 h-3.5" /> Texte sans contour
                    </SideBtn>
                  </>
                )}
                {(showAllTools || blkCfg.showImage) && (
                  <SideBtn onClick={() => imageUploadRef.current?.click()}>
                    <ImageIcon className="w-3.5 h-3.5" /> Image
                  </SideBtn>
                )}
                {(showAllTools || blkCfg.showTable) && (
                  <SideBtn onClick={() => insertTable(false, 'academic')}>
                    <Table2 className="w-3.5 h-3.5" /> Tableau
                  </SideBtn>
                )}
                {(showAllTools || blkCfg.showChart) && (
                  <SideBtn onClick={() => insertChart('column', 'Comparatif')}>
                    <BarChart3 className="w-3.5 h-3.5" /> Graphique
                  </SideBtn>
                )}
                {(showAllTools || blkCfg.showEquation) && (
                  <SideBtn onClick={() => setActiveModal('equation')}>
                    <Sigma className="w-3.5 h-3.5" /> Équation
                  </SideBtn>
                )}
                {blkCfg.showSlideLauncher && (
                  <SideBtn className="col-span-2 justify-center" onClick={() => setActiveModal('presentation')}>
                    <Play className="w-3.5 h-3.5 text-rose-600" /> Lancer le diaporama
                  </SideBtn>
                )}
                {(showAllTools || blkCfg.showIsbn) && (
                  <SideBtn
                    className="col-span-2 justify-center"
                    onClick={() =>
                      addCanvasElement(
                        {
                          id: createId('bar'),
                          pageIndex: activePageIndex,
                          pageId: activePage?.id ?? 'page-1',
                          type: 'barcode',
                          layerName: 'Code-barres ISBN',
                          xMm: 130,
                          yMm: 225,
                          widthMm: 52,
                          heightMm: 24,
                          rotationDeg: 0,
                          zIndex: doc.elements.length + 1,
                          opacity: 1,
                          locked: false,
                          visible: true,
                          wrapMode: 'in-front',
                          anchorType: 'page',
                          barcodeData: {
                            isbn: doc.cover.isbn || '978-2-1234-5678-9',
                            price: '',
                            showText: true,
                          },
                        },
                        'Insertion code-barres ISBN'
                      )
                    }
                  >
                    Code-barres ISBN
                  </SideBtn>
                )}
              </div>
            </SideSection>
          )}

          <SideSection title={`Icônes d’illustration (${ICON_CATALOG_COUNT})`}>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <label className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[var(--bs-muted)] shrink-0">Couleur</span>
                  <input
                    type="color"
                    aria-label="Couleur de l'icône à insérer"
                    value={iconColor}
                    onChange={(e) => setIconColor(e.target.value)}
                    className="w-6 h-5 border-0 bg-transparent cursor-pointer shrink-0"
                  />
                </label>
                <div className="flex items-center gap-1 shrink-0" title="Taille d'insertion (mm)">
                  {([6, 10, 16] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setIconSizeMm(sz)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition ${
                        iconSizeMm === sz
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[var(--bs-text)]'
                      }`}
                    >
                      {sz}mm
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {ICON_COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.color}
                    type="button"
                    title={sw.label}
                    aria-label={`Couleur ${sw.label}`}
                    onClick={() => setIconColor(sw.color)}
                    style={{ backgroundColor: sw.color }}
                    className={`w-4 h-4 rounded-full border transition ${
                      iconColor.toLowerCase() === sw.color.toLowerCase()
                        ? 'ring-2 ring-blue-500 ring-offset-1 border-white scale-110'
                        : 'border-black/15 hover:scale-110'
                    }`}
                  />
                ))}
              </div>

              <input
                type="search"
                aria-label="Rechercher une icône"
                value={iconSearch}
                onChange={(e) => {
                  setIconSearch(e.target.value);
                  setIconPage(0);
                }}
                placeholder="Rechercher (crayon, science, flèche…)"
                className="w-full px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px] outline-none focus:border-blue-500"
              />

              <select
                aria-label="Catégorie d'icônes"
                value={iconCategory}
                onChange={(e) => {
                  setIconCategory(e.target.value as IconCategoryId);
                  setIconPage(0);
                }}
                className="w-full px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px] outline-none"
              >
                {ICON_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.id === 'all' ? `${cat.label} (${ICON_CATALOG_COUNT})` : cat.label}
                  </option>
                ))}
              </select>

              {visibleIcons.length === 0 ? (
                <div className="py-4 text-center text-[11px] text-[var(--bs-muted)] border border-dashed border-[var(--bs-border)] rounded-lg">
                  Aucune icône trouvée pour « {iconSearch} ».
                </div>
              ) : (
                <div
                  role="grid"
                  aria-label="Catalogue d'icônes d'illustration"
                  className="grid grid-cols-6 gap-1 max-h-36 overflow-y-auto p-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/40"
                >
                  {visibleIcons.map((entry) => {
                    const IconComp = getLucideIconComponent(entry.name);
                    const displayName = formatIconDisplayName(entry.name);
                    return (
                      <button
                        key={entry.name}
                        type="button"
                        title={`Insérer : ${displayName}`}
                        aria-label={`Insérer l'icône ${entry.name}`}
                        onClick={() => insertIconElement(entry.name)}
                        className="aspect-square rounded-md border border-transparent hover:border-blue-500 hover:bg-[var(--bs-surface)] flex items-center justify-center p-1.5 transition"
                      >
                        <IconComp className="w-4 h-4 shrink-0" color={iconColor} strokeWidth={2} />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-1 text-[10.5px] text-[var(--bs-muted)]">
                <span className="truncate">{filteredIcons.length} icônes</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Page d'icônes précédente"
                    disabled={safeIconPage === 0}
                    onClick={() => setIconPage((p) => Math.max(0, p - 1))}
                    className="p-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] disabled:opacity-35"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="tabular-nums font-medium text-[var(--bs-text)]">
                    {safeIconPage + 1}/{totalIconPages}
                  </span>
                  <button
                    type="button"
                    aria-label="Page d'icônes suivante"
                    disabled={safeIconPage >= totalIconPages - 1}
                    onClick={() => setIconPage((p) => Math.min(totalIconPages - 1, p + 1))}
                    className="p-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] disabled:opacity-35"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </SideSection>

          {(showAllTools || blkCfg.showLiteraryInserts) && (
            <SideSection title="Éléments littéraires" badge="4">
              <div className="grid grid-cols-2 gap-1.5">
                <SideBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      {
                        id: createId('blk'),
                        sectionId: activeSection.id,
                        chapterId: selectedBlock?.chapterId,
                        type: 'paragraph',
                        styleId: 'quote',
                        runs: [{ text: '« Épigraphe ou citation littéraire… »', italic: true }],
                      },
                      'Épigraphe / Citation'
                    )
                  }
                >
                  Épigraphe / Citation
                </SideBtn>
                <SideBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      {
                        id: createId('blk'),
                        sectionId: activeSection.id,
                        chapterId: selectedBlock?.chapterId,
                        type: 'paragraph',
                        styleId: 'body',
                        align: 'center',
                        runs: [{ text: '* * *' }],
                      },
                      'Séparation de scène'
                    )
                  }
                >
                  Séparation (* * *)
                </SideBtn>
                <SideBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      {
                        id: createId('blk'),
                        sectionId: activeSection.id,
                        chapterId: selectedBlock?.chapterId,
                        type: 'paragraph',
                        styleId: 'note',
                        runs: [{ text: 'Note de l’auteur : …', italic: true }],
                      },
                      'Note de l’auteur'
                    )
                  }
                >
                  Note de l’auteur
                </SideBtn>
                <SideBtn
                  onClick={() =>
                    insertBlockAfter(
                      selectedBlock?.id ?? null,
                      {
                        id: createId('blk'),
                        sectionId: activeSection.id,
                        chapterId: selectedBlock?.chapterId,
                        type: 'paragraph',
                        styleId: 'body',
                        align: 'center',
                        runs: [{ text: 'À…', italic: true }],
                      },
                      'Dédicace'
                    )
                  }
                >
                  Dédicace
                </SideBtn>
              </div>
            </SideSection>
          )}

          <SideSection
            title={
              visibleCallouts.length > 0
                ? showAllTools
                  ? 'Tous les encadrés'
                  : bookProfile.calloutSectionTitle
                : 'Raccourcis éditoriaux'
            }
          >
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[11px] text-[var(--bs-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={insertCalloutInline}
                  onChange={(e) => setInsertCalloutInline(e.target.checked)}
                />
                Ancrer dans le flux texte (sinon libre &amp; déplaçable)
              </label>

              <button
                type="button"
                onClick={() => openDidacticModal(pinnedSlots[0]?.variant ?? visibleCallouts[0] ?? 'citation', insertCalloutInline)}
                className="w-full py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-2xs transition"
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span>Bibliothèque universelle · Page Concept</span>
              </button>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                {pinnedSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="min-w-0 flex items-stretch rounded-lg border border-[var(--bs-border)]/75 bg-[var(--bs-surface)] hover:border-blue-500 overflow-hidden transition"
                  >
                    <button
                      type="button"
                      onClick={() => openDidacticModal(slot.variant, insertCalloutInline)}
                      title={`${slot.label} — Ouvrir la page Concept`}
                      className="flex-1 min-w-0 px-2 py-1.5 text-left hover:bg-[var(--bs-surface-alt)]/70 transition flex items-start gap-1.5"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: slot.accentColor }}
                      />
                      <span className="min-w-0 flex-1 block">
                        <span className="block truncate text-[11px] font-medium text-[var(--bs-text)] leading-tight">
                          {slot.label}
                        </span>
                        <span className="block truncate text-[9px] text-[var(--bs-muted)] leading-tight mt-0.5">
                          {slot.familyLabel}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertPinnedSlotElement(slot)}
                      title={`Insertion rapide : ${slot.label}`}
                      aria-label={`Insertion rapide ${slot.label}`}
                      className="px-1.5 border-l border-[var(--bs-border)]/60 text-[var(--bs-muted)] hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-center shrink-0 transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </SideSection>

          <SideSection title="Modèles de pages" defaultCollapsed badge={String(visibleTemplates.length)}>
            <div className="space-y-1.5">
              {visibleTemplates.map((preset) => (
                <SideBtn
                  key={preset.id}
                  className="w-full justify-start"
                  onClick={() => {
                    const blocks = preset.insertBlocks(activeSection.id, selectedBlock?.chapterId);
                    const pageId = activePage?.id ?? `page-${activePageIndex + 1}`;
                    const els = preset.insertElements ? preset.insertElements(activePageIndex, pageId, doc.themeId) : [];
                    mutateDoc(
                      (prev) => ({
                        ...prev,
                        flow: blocks.length > 0 ? [...prev.flow, ...blocks] : prev.flow,
                        elements: els.length > 0 ? [...prev.elements, ...els] : prev.elements,
                      }),
                      `Page : ${preset.name}`
                    );
                    showToast(`${preset.name} inséré`);
                  }}
                >
                  {preset.name}
                </SideBtn>
              ))}
            </div>
          </SideSection>
        </>
      )}

      {/* 3. MISE EN PAGE */}
      {activeRibbonTab === 'mise-en-page' && (
        <>
          <SideSection title="Format & Orientation">
            <div className="grid grid-cols-3 gap-1">
              {QUICK_PAGE_FORMATS.map((fmtKey) => {
                const meta = PAGE_FORMATS[fmtKey];
                return (
                  <SideBtn
                    key={fmtKey}
                    active={activeSection.format === fmtKey}
                    onClick={() =>
                      updateSectionFormat(
                        activeSection.id,
                        buildSectionFormatPatch(fmtKey, activeSection),
                        `Format ${meta.shortLabel}`
                      )
                    }
                    title={meta.label}
                    className="justify-center px-1.5 py-1 text-[11px]"
                  >
                    {meta.shortLabel}
                  </SideBtn>
                );
              })}
            </div>
            <select
              aria-label="Format de page (ruban)"
              value={activeSection.format}
              onChange={(e) => {
                const nextFmt = e.target.value as PageFormatKey;
                updateSectionFormat(
                  activeSection.id,
                  buildSectionFormatPatch(nextFmt, activeSection),
                  `Format ${PAGE_FORMATS[nextFmt].shortLabel}`
                );
              }}
              className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
            >
              {PAGE_FORMAT_GROUPS.map((grp) => (
                <optgroup key={grp.label} label={grp.label}>
                  {grp.keys.map((k) => (
                    <option key={k} value={k}>
                      {PAGE_FORMATS[k].label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {activeSection.format === 'CUSTOM' && (
              <div className="grid grid-cols-2 gap-1.5">
                <label className="block">
                  <span className="text-[10px] text-[var(--bs-muted)]">Larg. (mm)</span>
                  <input
                    type="number"
                    aria-label="Largeur personnalisée (mm)"
                    min={50}
                    max={800}
                    value={activeSection.customWidthMm}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      updateSectionFormat(
                        activeSection.id,
                        { customWidthMm: Math.max(50, Math.min(800, v)) },
                        'Largeur perso'
                      );
                    }}
                    className="w-full mt-0.5 px-2 py-1 border border-[var(--bs-border)] rounded-lg bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-[var(--bs-muted)]">Haut. (mm)</span>
                  <input
                    type="number"
                    aria-label="Hauteur personnalisée (mm)"
                    min={50}
                    max={800}
                    value={activeSection.customHeightMm}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      updateSectionFormat(
                        activeSection.id,
                        { customHeightMm: Math.max(50, Math.min(800, v)) },
                        'Hauteur perso'
                      );
                    }}
                    className="w-full mt-0.5 px-2 py-1 border border-[var(--bs-border)] rounded-lg bg-[var(--bs-surface-alt)]"
                  />
                </label>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn
                active={activeSection.orientation === 'portrait'}
                onClick={() => updateSectionFormat(activeSection.id, { orientation: 'portrait' }, 'Portrait')}
              >
                Portrait
              </SideBtn>
              <SideBtn
                active={activeSection.orientation === 'landscape'}
                onClick={() => updateSectionFormat(activeSection.id, { orientation: 'landscape' }, 'Paysage')}
              >
                Paysage
              </SideBtn>
            </div>
          </SideSection>

          <SideSection title="Marges & Reliure">
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn
                active={!activeSection.mirrorMargins && activeSection.margins.top === 20 && activeSection.margins.inner === 20}
                onClick={() => updateSection({ margins: { top: 20, bottom: 20, inner: 20, outer: 18, gutter: 4 }, mirrorMargins: false }, 'Marges normales')}
              >
                Normales
              </SideBtn>
              <SideBtn
                active={!activeSection.mirrorMargins && activeSection.margins.top === 12 && activeSection.margins.inner === 12}
                onClick={() => updateSection({ margins: { top: 12, bottom: 12, inner: 12, outer: 12, gutter: 2 }, mirrorMargins: false }, 'Marges étroites')}
              >
                Étroites
              </SideBtn>
              <SideBtn
                className="col-span-2 justify-center"
                active={activeSection.mirrorMargins}
                onClick={() =>
                  updateSection(
                    { mirrorMargins: !activeSection.mirrorMargins, margins: { ...activeSection.margins, inner: 22, outer: 16, gutter: 6 } },
                    'Marges miroir'
                  )
                }
              >
                Livre relié (marges miroir)
              </SideBtn>
            </div>
            <label className="flex items-center justify-between pt-1">
              <span>Reliure (gutter)</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={activeSection.margins.gutter}
                  onChange={(e) =>
                    updateSection({ margins: { ...activeSection.margins, gutter: Number(e.target.value) } }, 'Reliure')
                  }
                  className="w-14 px-2 py-1 border border-[var(--bs-border)] rounded-lg bg-[var(--bs-surface-alt)]"
                />
                <span>mm</span>
              </div>
            </label>
          </SideSection>

          <SideSection title="Colonnes & Prépresse" defaultCollapsed>
            <div className="grid grid-cols-3 gap-1.5">
              {([1, 2, 3] as const).map((cols) => (
                <SideBtn key={cols} active={activeSection.columns === cols} onClick={() => updateSection({ columns: cols }, `${cols} col.`)}>
                  {cols} col.
                </SideBtn>
              ))}
            </div>
            <label className="flex items-center justify-between">
              <span>Fond perdu</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={activeSection.bleedMm}
                  onChange={(e) => updateSection({ bleedMm: Number(e.target.value) }, 'Fond perdu')}
                  className="w-14 px-2 py-1 border border-[var(--bs-border)] rounded-lg bg-[var(--bs-surface-alt)]"
                />
                <span>mm</span>
              </div>
            </label>
          </SideSection>
        </>
      )}

      {/* 4. CONCEPTION */}
      {activeRibbonTab === 'conception' && (
        <>
          <SideSection title="Thèmes graphiques">
            <div
              role="group"
              aria-label="Portée d'application du thème"
              className="grid grid-cols-4 gap-1 p-1 rounded-[7px] bg-[var(--bs-surface-alt)] border border-[var(--bs-border)] mb-2"
            >
              {(
                [
                  ['book', 'Livre'],
                  ['chapter', 'Chapitre'],
                  ['page', 'Page'],
                  ['component', 'Composant'],
                ] as const
              ).map(([sc, lbl]) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setThemeScope(sc)}
                  className={`py-1 px-1 rounded-[5px] text-[10px] font-semibold transition ${
                    themeScope === sc
                      ? 'bs-edit-primary'
                      : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => applyThemeWithScope(t.id, themeScope)}
                  title={t.description}
                  className={`w-full px-2.5 py-2 rounded-[7px] border text-left flex items-center justify-between gap-2 transition ${
                    doc.themeId === t.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-200 font-semibold'
                      : 'border-[var(--bs-border)] hover:border-blue-400 bg-[var(--bs-surface-alt)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs truncate">{t.name}</div>
                    <div className="text-[10px] text-[var(--bs-muted)] truncate">{t.description}</div>
                  </div>
                  <div className="flex items-center shrink-0">
                    <span className="w-3.5 h-3.5 rounded-full border border-white" style={{ backgroundColor: t.palette.primary }} />
                    <span className="w-3.5 h-3.5 rounded-full -ml-1.5 border border-white" style={{ backgroundColor: t.palette.accent }} />
                  </div>
                </button>
              ))}
            </div>
          </SideSection>

          <SideSection title="Fond de page & Couverture">
            <select
              value={activeSection.backgroundPattern ?? 'none'}
              onChange={(e) =>
                updateSection(
                  { backgroundPattern: e.target.value as 'none' | 'dots' | 'grid' | 'lined' | 'parchment' },
                  'Motif de page'
                )
              }
              className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
            >
              <option value="none">Fond uni</option>
              <option value="dots">Papier pointillé</option>
              <option value="grid">Quadrillage millimétré</option>
              <option value="lined">Lignes d’écriture</option>
              <option value="parchment">Papier crème éditorial</option>
            </select>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span>Couleur de section</span>
              <div className="flex items-center gap-1">
                <input
                  type="color"
                  value={activeSection.backgroundColor || '#FFFFFF'}
                  onChange={(e) => updateSection({ backgroundColor: e.target.value }, 'Fond de section')}
                  className="w-6 h-6 border-0 bg-transparent cursor-pointer"
                />
                {activeSection.backgroundColor !== '#FFFFFF' && (
                  <button
                    type="button"
                    onClick={() => updateSection({ backgroundColor: '#FFFFFF' }, 'Fond blanc')}
                    className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] text-[10px]"
                  >
                    Blanc
                  </button>
                )}
              </div>
            </div>
            <SideBtn className="w-full justify-center" onClick={() => setActiveModal('cover-studio')}>
              <Palette className="w-3.5 h-3.5" /> Ouvrir Studio Couverture
            </SideBtn>
          </SideSection>

          <SideSection title="Palette globale du livre" defaultCollapsed>
            {(() => {
              const pal = doc.bookPalette ?? paletteFromTheme(doc.themeId);
              return (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-1.5 text-[10px] text-center">
                    {(
                      [
                        ['primary', 'Princ.'],
                        ['secondary', 'Second.'],
                        ['accent', 'Accent'],
                        ['softSurface', 'Fond'],
                      ] as const
                    ).map(([key, lbl]) => (
                      <label key={key} className="flex flex-col items-center gap-1 cursor-pointer">
                        <input
                          type="color"
                          aria-label={`Couleur globale ${lbl}`}
                          value={pal[key]}
                          onChange={(e) => {
                            const next = { ...pal, [key]: e.target.value };
                            mutateDoc(
                              (prev) => updateBookPaletteAndPropagate(prev, next),
                              `Palette globale ${lbl}`
                            );
                          }}
                          className="w-8 h-6 bs-color-swatch"
                        />
                        <span className="text-[var(--bs-muted)]">{lbl}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      mutateDoc(
                        (prev) => updateBookPaletteAndPropagate(prev, paletteFromTheme(prev.themeId)),
                        'Réinitialiser palette globale'
                      )
                    }
                    className="w-full py-1 px-2 rounded-lg border border-[var(--bs-border)] text-[10.5px] font-medium text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
                  >
                    Réinitialiser depuis le thème
                  </button>
                </div>
              );
            })()}
          </SideSection>
        </>
      )}

      {/* 5. DESSIN */}
      {activeRibbonTab === 'dessin' && (
        <>
          <SideSection title="Outils de tracé">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['select', 'Sélection', MousePointer2],
                  ['pencil', 'Crayon', Pencil],
                  ['pen', 'Stylo', PenTool],
                  ['brush', 'Pinceau', Sparkles],
                  ['highlighter', 'Surligneur', Highlighter],
                  ['line', 'Ligne', Eraser],
                  ['arrow', 'Flèche', ArrowUp],
                  ['connector', 'Connecteur', Indent],
                ] as const
              ).map(([toolId, lbl, Icon]) => (
                <SideBtn
                  key={toolId}
                  active={activeTool === toolId}
                  onClick={() => {
                    setActiveTool(toolId);
                    if (toolId !== 'select') {
                      showToast(`Outil « ${lbl} » actif : tracez directement sur la page`);
                    }
                  }}
                >
                  <Icon className="w-3.5 h-3.5" /> {lbl}
                </SideBtn>
              ))}
            </div>
          </SideSection>
          <SideSection title="Couleur & Épaisseur">
            <label className="flex items-center justify-between">
              <span>Couleur du trait</span>
              <input
                type="color"
                value={drawColor}
                onChange={(e) => setDrawColor(e.target.value)}
                className="w-7 h-6 border-0 bg-transparent cursor-pointer"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span>Épaisseur</span>
                <span>{drawWidthPt} pt</span>
              </div>
              <input
                type="range"
                min={1}
                max={14}
                step={0.5}
                value={drawWidthPt}
                onChange={(e) => setDrawWidthPt(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <SideBtn
              className="w-full justify-center"
              disabled={!pageHasDrawings}
              onClick={() => {
                const lastDraw = [...doc.elements]
                  .reverse()
                  .find((e) => e.pageIndex === activePageIndex && e.type === 'drawing');
                if (lastDraw) {
                  mutateDoc(
                    (prev) => ({ ...prev, elements: prev.elements.filter((e) => e.id !== lastDraw.id) }),
                    'Gommer dernier tracé'
                  );
                  showToast('Dernier tracé effacé');
                }
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Gommer dernier tracé
            </SideBtn>
          </SideSection>
        </>
      )}

      {/* 6. FORMES */}
      {activeRibbonTab === 'formes' && (
        <>
          <SideSection title="Formes géométriques & Diagrammes">
            <div className="grid grid-cols-2 gap-1.5">
              {SHAPE_GALLERY.map((s) => (
                <button
                  key={s.kind}
                  onClick={() => insertShape(s.kind, s.label)}
                  title={`${s.group} : ${s.label}`}
                  className="p-2 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 hover:bg-[var(--bs-surface)] flex items-center gap-2 text-left transition"
                >
                  <div className="w-5 h-5 shrink-0">
                    <ShapeSvgRenderer kind={s.kind} fill="#DBEAFE" stroke="#2563EB" strokeWidthPt={1.5} />
                  </div>
                  <span className="text-[11px] font-medium truncate">{s.label}</span>
                </button>
              ))}
            </div>
          </SideSection>

          <SideSection title="Arrangement & Calques" defaultCollapsed>
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn onClick={groupSelectedElements} disabled={selectedElementIds.length < 2}>
                <Group className="w-3.5 h-3.5" /> Grouper
              </SideBtn>
              <SideBtn onClick={ungroupSelectedElements} disabled={selectedElementIds.length === 0}>
                <Ungroup className="w-3.5 h-3.5" /> Dissocier
              </SideBtn>
              <SideBtn onClick={() => alignSelectedElements('center')} disabled={selectedElementIds.length === 0}>
                <AlignCenter className="w-3.5 h-3.5" /> Centrer
              </SideBtn>
              <SideBtn onClick={() => selectedElement && reorderElementZ(selectedElement.id, 'front')} disabled={!selectedElement}>
                <ArrowUp className="w-3.5 h-3.5" /> 1er plan
              </SideBtn>
              <SideBtn onClick={() => selectedElement && reorderElementZ(selectedElement.id, 'back')} disabled={!selectedElement}>
                <ArrowDown className="w-3.5 h-3.5" /> Arrière
              </SideBtn>
            </div>
          </SideSection>
        </>
      )}

      {/* 7. IMAGES */}
      {activeRibbonTab === 'images' && (
        <>
          <SideSection title="Importer & Remplacer">
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn onClick={() => imageUploadRef.current?.click()}>
                <ImageIcon className="w-3.5 h-3.5" /> Importer
              </SideBtn>
              <SideBtn disabled={!selectedElement || selectedElement.type !== 'image'} onClick={() => replaceImgRef.current?.click()}>
                <RefreshCw className="w-3.5 h-3.5" /> Remplacer
              </SideBtn>
            </div>
            {(!selectedElement || selectedElement.type !== 'image') && (
              <div className="text-[10.5px] text-[var(--bs-muted)]">
                Importez ou sélectionnez une image pour activer les cadres et l’habillage.
              </div>
            )}
          </SideSection>
          <SideSection title="Cadres photo">
            <div className="grid grid-cols-2 gap-1.5">
              {(['none', 'rounded', 'circle', 'oval', 'polaroid', 'editorial', 'double', 'shadow'] as ImageFramePreset[]).map((fr) => (
                <SideBtn
                  key={fr}
                  disabled={!selectedElement || selectedElement.type !== 'image'}
                  active={selectedElement?.imageData?.frame === fr}
                  onClick={() =>
                    selectedElement?.imageData &&
                    updateCanvasElement(selectedElement.id, { imageData: { ...selectedElement.imageData, frame: fr } }, `Cadre ${fr}`)
                  }
                >
                  {fr}
                </SideBtn>
              ))}
            </div>
          </SideSection>
          <SideSection title="Habillage & Symétrie" defaultCollapsed>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['in-front', 'Devant'],
                  ['behind', 'Derrière'],
                  ['top-bottom', 'Haut/Bas'],
                  ['square', 'Encadré'],
                ] as [WrapMode, string][]
              ).map(([wm, lbl]) => (
                <SideBtn
                  key={wm}
                  disabled={!selectedElement}
                  active={selectedElement?.wrapMode === wm}
                  onClick={() => selectedElement && updateCanvasElement(selectedElement.id, { wrapMode: wm }, `Habillage ${lbl}`)}
                >
                  {lbl}
                </SideBtn>
              ))}
              <SideBtn disabled={!selectedElement} active={Boolean(selectedElement?.flipX)} onClick={() => selectedElement && updateCanvasElement(selectedElement.id, { flipX: !selectedElement.flipX }, 'Miroir H')}>
                <FlipHorizontal className="w-3.5 h-3.5" /> Miroir H
              </SideBtn>
              <SideBtn disabled={!selectedElement} active={Boolean(selectedElement?.flipY)} onClick={() => selectedElement && updateCanvasElement(selectedElement.id, { flipY: !selectedElement.flipY }, 'Miroir V')}>
                <FlipVertical className="w-3.5 h-3.5" /> Miroir V
              </SideBtn>
            </div>
          </SideSection>
        </>
      )}

      {/* 8. TABLEAUX */}
      {activeRibbonTab === 'tableaux' && (
        <>
          <SideSection title="Insérer un tableau">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] text-[var(--bs-muted)]">Lignes</span>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={tableRows}
                  onChange={(e) => setTableRows(Math.max(1, Math.min(25, Number(e.target.value) || 1)))}
                  className="w-full mt-0.5 px-2 py-1 border border-[var(--bs-border)] rounded-lg bg-[var(--bs-surface-alt)]"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--bs-muted)]">Colonnes</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={tableCols}
                  onChange={(e) => setTableCols(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                  className="w-full mt-0.5 px-2 py-1 border border-[var(--bs-border)] rounded-lg bg-[var(--bs-surface-alt)]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn onClick={() => insertTable(false, 'academic')}>
                <Table2 className="w-3.5 h-3.5" /> Fluide
              </SideBtn>
              <SideBtn onClick={() => insertTable(true, 'modern')}>
                <Layers className="w-3.5 h-3.5" /> Libre
              </SideBtn>
              <SideBtn className="col-span-2 justify-center" onClick={() => csvUploadRef.current?.click()}>
                <FileSpreadsheet className="w-3.5 h-3.5" /> Importer CSV
              </SideBtn>
            </div>
          </SideSection>
          <SideSection title="Styles prédéfinis" defaultCollapsed>
            <div className="grid grid-cols-2 gap-1.5">
              {(['simple', 'academic', 'modern', 'colorful', 'minimal', 'comparative', 'pedagogical'] as TablePreset[]).map((preset) => {
                const activePreset =
                  selectedBlock?.type === 'table'
                    ? selectedBlock.table?.preset
                    : selectedElement?.type === 'table'
                    ? selectedElement.tableData?.preset
                    : undefined;
                return (
                  <SideBtn
                    key={preset}
                    active={activePreset === preset}
                    onClick={() => {
                      if (selectedBlock?.type === 'table' && selectedBlock.table) {
                        updateBlock(selectedBlock.id, { table: { ...selectedBlock.table, preset } }, `Style tableau ${preset}`);
                      } else if (selectedElement?.type === 'table' && selectedElement.tableData) {
                        updateCanvasElement(selectedElement.id, { tableData: { ...selectedElement.tableData, preset } }, `Style tableau ${preset}`);
                      } else {
                        insertTable(false, preset);
                      }
                    }}
                  >
                    {preset}
                  </SideBtn>
                );
              })}
            </div>
            <SideBtn
              className="w-full justify-center"
              disabled={selectedBlock?.type !== 'table' && selectedElement?.type !== 'table'}
              onClick={() => setActiveModal('table-edit')}
            >
              Éditer cellules &amp; trier
            </SideBtn>
          </SideSection>
        </>
      )}

      {/* 9. GRAPHIQUES */}
      {activeRibbonTab === 'graphiques' && (
        <>
          <SideSection title="Graphiques vectoriels">
            <div className="grid grid-cols-2 gap-1.5">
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
                <SideBtn key={ct} onClick={() => insertChart(ct, `Graphique ${lbl}`)}>
                  <PieChart className="w-3.5 h-3.5" /> {lbl}
                </SideBtn>
              ))}
            </div>
          </SideSection>
          <SideSection title="Données" defaultCollapsed>
            <SideBtn className="w-full justify-center" disabled={selectedElement?.type !== 'chart'} onClick={() => setActiveModal('chart-edit')}>
              Éditer les données du graphique
            </SideBtn>
            {selectedElement?.type !== 'chart' && (
              <div className="text-[10.5px] text-[var(--bs-muted)]">
                Insérez ou sélectionnez un graphique pour modifier ses séries et valeurs.
              </div>
            )}
          </SideSection>
        </>
      )}

      {/* 10. RÉFÉRENCES */}
      {activeRibbonTab === 'references' && (
        <>
          <SideSection title="Chapitres & Sommaire">
            <div className="space-y-1.5">
              {showNewChapterForm ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = newChapterTitle.trim();
                    if (!trimmed) return;
                    const res = addChapterToDocument(doc, trimmed);
                    mutateDoc(() => res.doc, `Ajout chapitre ${trimmed}`);
                    setSelectedBlockId(res.headingBlock.id);
                    setShowNewChapterForm(false);
                    setNewChapterTitle('Nouveau Chapitre');
                    showToast(`Chapitre « ${trimmed} » créé`);
                  }}
                  className="p-2 rounded-lg border border-blue-400 bg-[var(--bs-surface-alt)] space-y-1.5"
                >
                  <input
                    autoFocus
                    type="text"
                    value={newChapterTitle}
                    onChange={(e) => setNewChapterTitle(e.target.value)}
                    placeholder="Titre du chapitre…"
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setShowNewChapterForm(false);
                    }}
                    className="w-full px-2 py-1 text-xs rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] outline-none"
                  />
                  <div className="flex gap-1">
                    <button
                      type="submit"
                      className="flex-1 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold"
                    >
                      Créer
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewChapterForm(false)}
                      className="px-2 py-1 rounded border border-[var(--bs-border)] text-[11px]"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              ) : (
                <SideBtn
                  className="w-full justify-start"
                  onClick={() => {
                    setNewChapterTitle(`Chapitre ${doc.chapters.length + 1}`);
                    setShowNewChapterForm(true);
                  }}
                >
                  <BookMarked className="w-3.5 h-3.5" /> Nouveau chapitre
                </SideBtn>
              )}
              <SideBtn
                className="w-full justify-start"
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
                    setSelectedBlockId(tocBlk.id);
                    showToast('Sommaire automatique inséré en tête de livre');
                  }
                }}
              >
                Sommaire automatique
              </SideBtn>
            </div>
          </SideSection>
          <SideSection title="En-têtes, Pieds & Appareil critique">
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn active={activeSection.header.enabled} onClick={() => updateSection({ header: { ...activeSection.header, enabled: !activeSection.header.enabled } }, 'En-tête')}>
                En-tête
              </SideBtn>
              <SideBtn active={activeSection.footer.enabled} onClick={() => updateSection({ footer: { ...activeSection.footer, enabled: !activeSection.footer.enabled } }, 'Pied')}>
                Pied de page
              </SideBtn>
              <SideBtn className="col-span-2 justify-center" active={activeSection.differentFirstPage} onClick={() => updateSection({ differentFirstPage: !activeSection.differentFirstPage }, '1re page isolée')}>
                1re page différente
              </SideBtn>
              {(
                [
                  ['bibliography', 'Bloc Bibliographie', 'Bibliographie insérée en fin de livre'],
                  ['glossary', 'Bloc Glossaire', 'Glossaire inséré en fin de livre'],
                  ['index', 'Index alphabétique', 'Index alphabétique inséré en fin de livre'],
                ] as const
              ).map(([bType, lbl, msg]) => {
                const existing = doc.flow.find((b) => b.type === bType);
                return (
                  <SideBtn
                    key={bType}
                    active={Boolean(existing)}
                    onClick={() => {
                      if (existing) {
                        setSelectedBlockId(existing.id);
                        showToast('Bloc déjà présent dans le document');
                        return;
                      }
                      const newBlk: FlowBlock = {
                        id: createId(bType.slice(0, 3)),
                        sectionId: doc.sections[doc.sections.length - 1]?.id ?? activeSection.id,
                        type: bType,
                        styleId: 'body',
                        runs: [],
                      };
                      mutateDoc((prev) => ({ ...prev, flow: [...prev.flow, newBlk] }), `Insertion ${lbl}`);
                      setSelectedBlockId(newBlk.id);
                      showToast(msg);
                    }}
                  >
                    <BookMarked className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{lbl}</span>
                  </SideBtn>
                );
              })}
              <SideBtn className="col-span-2 justify-center" onClick={() => setActiveModal('notes-biblio')}>
                <BookmarkPlus className="w-3.5 h-3.5" /> Notes, Biblio, Glossaire &amp; Index
              </SideBtn>
            </div>
          </SideSection>
          <SideSection title="Notes de bas de page">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const targetBlock = selectedBlockId ?? doc.flow[0]?.id;
                const txt = quickFootnoteText.trim();
                if (!txt || !targetBlock) return;
                mutateDoc(
                  (prev) => ({
                    ...prev,
                    footnotes: [
                      ...prev.footnotes,
                      { id: createId('fn'), number: prev.footnotes.length + 1, text: txt, blockId: targetBlock },
                    ],
                  }),
                  'Insertion note de bas de page'
                );
                setQuickFootnoteText('');
                showToast('Note ajoutée au pied de la page du bloc sélectionné');
              }}
              className="space-y-1.5"
            >
              <input
                type="text"
                value={quickFootnoteText}
                onChange={(e) => setQuickFootnoteText(e.target.value)}
                placeholder="Texte de la note…"
                aria-label="Texte rapide de note de bas de page"
                className="w-full px-2 py-1 text-[11px] bs-input"
              />
              <SideBtn className="w-full justify-center" onClick={() => {
                const targetBlock = selectedBlockId ?? doc.flow[0]?.id;
                const txt = quickFootnoteText.trim();
                if (!txt || !targetBlock) {
                  setActiveModal('notes-biblio');
                  return;
                }
                mutateDoc(
                  (prev) => ({
                    ...prev,
                    footnotes: [
                      ...prev.footnotes,
                      { id: createId('fn'), number: prev.footnotes.length + 1, text: txt, blockId: targetBlock },
                    ],
                  }),
                  'Insertion note de bas de page'
                );
                setQuickFootnoteText('');
                showToast('Note ajoutée au pied de la page');
              }}>
                <Plus className="w-3.5 h-3.5" /> Note bas de page ({doc.footnotes.length})
              </SideBtn>
            </form>
            <div className="grid grid-cols-2 gap-1 pt-1">
              <SideBtn
                active={(doc.footnotePlacement ?? 'bottom') === 'bottom'}
                onClick={() => mutateDoc((prev) => ({ ...prev, footnotePlacement: 'bottom' }), 'Notes en bas de page')}
              >
                Bas de page
              </SideBtn>
              <SideBtn
                active={doc.footnotePlacement === 'margin'}
                onClick={() => mutateDoc((prev) => ({ ...prev, footnotePlacement: 'margin' }), 'Notes en marge')}
              >
                En marge
              </SideBtn>
            </div>
          </SideSection>
        </>
      )}

      {/* 11. RÉVISION */}
      {activeRibbonTab === 'revision' && (
        <>
          <SideSection title="Qualité & Typographie">
            <div className="space-y-1.5">
              <SideBtn className="w-full justify-start" onClick={() => setActiveModal('preflight')}>
                <BookOpenCheck className="w-3.5 h-3.5 text-[var(--bs-muted)] shrink-0" /> Lancer le contrôle prépresse
              </SideBtn>
              <SideBtn className="w-full justify-start" onClick={() => setActiveModal('ai-assistant')}>
                <Sparkles className="w-3.5 h-3.5 text-[var(--bs-muted)] shrink-0" /> Assistant IA éditorial
              </SideBtn>
              <SideBtn
                className="w-full justify-start"
                onClick={() => {
                  mutateDoc((prev) => autoFixTypography(autoFixTypography(prev, 'fix-double-spaces'), 'fix-fr-punctuation'), 'Correction typographique FR');
                  showToast('Typographie française normalisée');
                }}
              >
                Corriger typographie FR
              </SideBtn>
            </div>
          </SideSection>
          <SideSection title="Commentaires & Versions" defaultCollapsed>
            <div className="space-y-1.5">
              <SideBtn className="w-full justify-start" onClick={() => setActiveModal('notes-biblio')}>
                Commentaires ({doc.comments.length})
              </SideBtn>
              <SideBtn className="w-full justify-start" onClick={() => createManualSnapshot(`Point ${new Date().toLocaleTimeString('fr-FR')}`)}>
                Créer un instantané
              </SideBtn>
              <SideBtn className="w-full justify-start" onClick={() => setActiveModal('history')}>
                Comparer / Restaurer version
              </SideBtn>
            </div>
          </SideSection>
        </>
      )}

      {/* 12. AFFICHAGE */}
      {activeRibbonTab === 'affichage' && (
        <>
          <SideSection title="Mode d’affichage">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['single', 'Page seule'],
                  ['facing', 'Vis-à-vis'],
                  ['grid', 'Multi-pages'],
                  ['flow', 'Flux continu'],
                ] as const
              ).map(([vm, lbl]) => (
                <SideBtn key={vm} active={preferences.viewMode === vm} onClick={() => updatePreferences({ viewMode: vm })}>
                  {lbl}
                </SideBtn>
              ))}
            </div>
          </SideSection>
          <SideSection title="Zoom">
            <div className="flex items-center gap-1.5">
              <SideBtn
                disabled={preferences.zoom <= MIN_ZOOM + 0.001}
                onClick={() => updatePreferences({ zoom: Number((preferences.zoom - 0.1).toFixed(2)) })}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </SideBtn>
              <span className="flex-1 text-center font-bold">{Math.round(preferences.zoom * 100)}%</span>
              <SideBtn
                disabled={preferences.zoom >= MAX_ZOOM - 0.001}
                onClick={() => updatePreferences({ zoom: Number((preferences.zoom + 0.1).toFixed(2)) })}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </SideBtn>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[0.5, 0.75, 1.0, 1.5].map((preset) => (
                <SideBtn
                  key={preset}
                  active={Math.round(preferences.zoom * 100) === Math.round(preset * 100)}
                  onClick={() => updatePreferences({ zoom: preset })}
                  className="justify-center"
                >
                  {Math.round(preset * 100)}%
                </SideBtn>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn
                onClick={() => {
                  const leftW = preferences.leftPanelOpen ? (preferences.leftPanelWidthPx ?? 244) : 0;
                  const rightW = preferences.rightPanelOpen ? (preferences.rightPanelWidthPx ?? 264) : 0;
                  const estWidth = Math.max(320, (typeof window !== 'undefined' ? window.innerWidth : 1280) - leftW - rightW);
                  const pageW = activePage?.widthMm ?? 210;
                  updatePreferences({ zoom: computeFitZoom(estWidth, pageW, preferences.viewMode) });
                }}
              >
                Ajuster largeur
              </SideBtn>
              <SideBtn
                active={isFocusMode}
                onClick={toggleFocusMode}
                title="Replier panneaux et ruban pour libérer le centre"
              >
                <Maximize2 className="w-3 h-3" /> Mode Focus
              </SideBtn>
              <SideBtn
                className="col-span-2 justify-center"
                onClick={async () => {
                  const { toggleNativeFullscreen } = await import('../../core/editorial/fullscreen');
                  const res = await toggleNativeFullscreen(document);
                  if (res.method === 'fallback' && res.active) {
                    updatePreferences({ leftPanelOpen: false, rightPanelOpen: false });
                    showToast('Mode Focus activé (plein écran navigateur bloqué par le cadre d’aperçu)');
                  }
                }}
                title="Passer en plein écran sans barre d’adresse"
              >
                <Maximize2 className="w-3 h-3" /> Plein écran
              </SideBtn>
            </div>
          </SideSection>
          <SideSection title="Repères & Thème" defaultCollapsed>
            <div className="grid grid-cols-2 gap-1.5">
              <SideBtn active={preferences.showRulers} onClick={() => updatePreferences({ showRulers: !preferences.showRulers })}>
                <Ruler className="w-3.5 h-3.5" /> Règles
              </SideBtn>
              <SideBtn active={preferences.showGrid} onClick={() => updatePreferences({ showGrid: !preferences.showGrid })}>
                <Grid className="w-3.5 h-3.5" /> Grille
              </SideBtn>
              <SideBtn active={preferences.snapToGrid} onClick={() => updatePreferences({ snapToGrid: !preferences.snapToGrid })}>
                Magnét. grille
              </SideBtn>
              <SideBtn active={preferences.snapToGuides} onClick={() => updatePreferences({ snapToGuides: !preferences.snapToGuides })}>
                Guides dyn.
              </SideBtn>
              <SideBtn active={preferences.showMargins} onClick={() => updatePreferences({ showMargins: !preferences.showMargins })}>
                Marges
              </SideBtn>
              <SideBtn active={preferences.showSafetyZone} onClick={() => updatePreferences({ showSafetyZone: !preferences.showSafetyZone })}>
                Sécurité
              </SideBtn>
              <SideBtn active={preferences.showBleed} onClick={() => updatePreferences({ showBleed: !preferences.showBleed })}>
                Fonds perdus
              </SideBtn>
              <SideBtn
                active={Boolean(preferences.showPreflightOverlay)}
                onClick={() => updatePreferences({ showPreflightOverlay: !preferences.showPreflightOverlay })}
              >
                Alertes prépresse
              </SideBtn>
              {((preferences.guides?.xMm.length ?? 0) + (preferences.guides?.yMm.length ?? 0)) > 0 && (
                <SideBtn
                  className="col-span-2 justify-center"
                  onClick={() => updatePreferences({ guides: { xMm: [], yMm: [] } })}
                >
                  Effacer repères ({(preferences.guides?.xMm.length ?? 0) + (preferences.guides?.yMm.length ?? 0)})
                </SideBtn>
              )}
              <SideBtn className="col-span-2 justify-center" onClick={() => updatePreferences({ uiTheme: preferences.uiTheme === 'dark' ? 'light' : 'dark' })}>
                {preferences.uiTheme === 'dark' ? 'Passer au mode clair' : 'Passer au mode sombre'}
              </SideBtn>
            </div>
          </SideSection>
        </>
      )}

      {/* 13. ANIMATION ET PRÉSENTATION */}
      {activeRibbonTab === 'animation' && (
        <>
          <SideSection title="Diaporama">
            <SideBtn className="w-full justify-center" onClick={() => setActiveModal('presentation')}>
              <Play className="w-3.5 h-3.5 text-blue-600" /> Lancer la présentation
            </SideBtn>
          </SideSection>
          <SideSection title="Transition de la page">
            <div className="grid grid-cols-2 gap-1.5">
              {(['none', 'fade', 'slide', 'zoom'] as const).map((tr) => (
                <SideBtn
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
                </SideBtn>
              ))}
            </div>
          </SideSection>
          <SideSection title="Animation de l’objet (hors PDF)" defaultCollapsed>
            <div className="grid grid-cols-2 gap-1.5">
              {(['none', 'fade', 'slide-up', 'slide-left', 'zoom'] as const).map((eff) => (
                <SideBtn
                  key={eff}
                  disabled={!selectedElement}
                  active={selectedElement?.animation?.effect === eff}
                  onClick={() =>
                    selectedElement &&
                    updateCanvasElement(selectedElement.id, { animation: { effect: eff, order: 1, durationMs: 450 } }, `Animation ${eff}`)
                  }
                >
                  {eff === 'none' ? 'Aucune' : eff}
                </SideBtn>
              ))}
            </div>
            {!selectedElement && (
              <div className="text-[10.5px] text-[var(--bs-muted)]">
                Sélectionnez un objet sur la page pour lui attribuer une animation de diaporama.
              </div>
            )}
          </SideSection>
        </>
      )}

      {/* 14. EXPORTATION */}
      {activeRibbonTab === 'exportation' && (
        <>
          <SideSection title="PDF Professionnel">
            <div className="space-y-1.5">
              <SideBtn
                className="w-full justify-start"
                onClick={async () => {
                  try {
                    const bytes = await exportDocumentToPdfBytes(doc, {
                      preset: 'standard',
                      includeCover: true,
                      includeCropMarks: false,
                      includeBleed: false,
                      includeClickableToc: true,
                    });
                    triggerDownload(pdfBytesToBlob(bytes), `${doc.title}.pdf`);
                    showToast('PDF Standard exporté avec sommaire cliquable');
                  } catch {
                    showToast('Erreur lors de la génération du PDF');
                  }
                }}
              >
                <FileDown className="w-3.5 h-3.5 text-[var(--bs-muted)]" /> PDF Standard
              </SideBtn>
              <SideBtn
                className="w-full justify-start"
                onClick={async () => {
                  try {
                    const bytes = await exportDocumentToPdfBytes(doc, {
                      preset: 'print',
                      includeCover: true,
                      includeCropMarks: true,
                      includeBleed: true,
                      includeClickableToc: true,
                    });
                    triggerDownload(pdfBytesToBlob(bytes), `${doc.title}-imprimerie.pdf`);
                    showToast('PDF Imprimerie (fonds perdus + traits de coupe) exporté');
                  } catch {
                    showToast('Erreur lors de la génération du PDF Imprimeur');
                  }
                }}
              >
                <Printer className="w-3.5 h-3.5 text-[var(--bs-muted)]" /> PDF Imprimeur
              </SideBtn>
            </div>
          </SideSection>
          <SideSection title="Numérique, Bureautique & Projet">
            <div className="space-y-1.5">
              <SideBtn
                className="w-full justify-start"
                onClick={async () => {
                  try {
                    const blob = await exportDocumentToEpubBlob(doc);
                    triggerDownload(blob, `${doc.title}.epub`);
                    showToast('E-book EPUB (.epub) exporté');
                  } catch {
                    showToast('Erreur lors de l’export EPUB');
                  }
                }}
              >
                Export E-book (.epub)
              </SideBtn>
              <SideBtn
                className="w-full justify-start"
                onClick={async () => {
                  try {
                    const blob = await exportDocumentToDocxBlob(doc);
                    triggerDownload(blob, `${doc.title}.docx`);
                    showToast('Document Word (.docx) exporté');
                  } catch {
                    showToast('Erreur lors de l’export Word');
                  }
                }}
              >
                Export Word (.docx)
              </SideBtn>
              <SideBtn
                className="w-full justify-start"
                onClick={async () => {
                  try {
                    const blob = await exportDocumentToPptxBlob(doc);
                    triggerDownload(blob, `${doc.title}.pptx`);
                    showToast('Présentation PowerPoint (.pptx) exportée');
                  } catch {
                    showToast('Erreur lors de l’export PowerPoint');
                  }
                }}
              >
                Export PowerPoint (.pptx)
              </SideBtn>
              <SideBtn
                className="w-full justify-start"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
                  triggerDownload(blob, `${doc.title}.bookstudio.json`);
                  showToast('Projet BookStudio sauvegardé en fichier local');
                }}
              >
                Sauvegarde projet (.json)
              </SideBtn>
            </div>
          </SideSection>
          <SideSection title="Options avancées" defaultCollapsed>
            <div className="space-y-1.5">
              <SideBtn className="w-full justify-center" onClick={() => setActiveModal('preflight')}>
                <BookOpenCheck className="w-3.5 h-3.5 text-[var(--bs-muted)] shrink-0" /> Contrôle qualité prépresse
              </SideBtn>
              <SideBtn className="w-full justify-center" onClick={() => setActiveModal('export')}>
                Ouvrir la boîte d’export complète
              </SideBtn>
            </div>
          </SideSection>
        </>
      )}
    </div>
  );
};
