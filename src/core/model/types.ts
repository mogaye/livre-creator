export type PageFormatKey =
  | 'A3'
  | 'A4'
  | 'A5'
  | 'A6'
  | 'B4'
  | 'B5'
  | 'POCHE'
  | 'ROMAN'
  | 'ROYAL'
  | 'TRADE_6X9'
  | 'LETTER'
  | 'LEGAL'
  | 'TABLOID'
  | 'SQUARE'
  | 'CUSTOM';

export type PageOrientation = 'portrait' | 'landscape';

export type ProjectCategory =
  | 'livres-scolaires'
  | 'manuels-pedagogiques'
  | 'cahiers-exercices'
  | 'litterature'
  | 'formation'
  | 'guides-pratiques'
  | 'livres-professionnels'
  | 'magazines'
  | 'catalogues'
  | 'rapports-memoires'
  | 'presentations-visuelles'
  | 'documents-personnalises';

export type ProjectStatus = 'draft' | 'review' | 'ready' | 'archived';

export type TextAlign = 'left' | 'center' | 'right' | 'justify';

export type NumberingFormat =
  | 'arabic'
  | 'roman-upper'
  | 'roman-lower'
  | 'alpha-upper'
  | 'alpha-lower'
  | 'none';

export type WrapMode = 'in-front' | 'behind' | 'top-bottom' | 'square';

export type ImageFramePreset =
  | 'none'
  | 'rectangle'
  | 'rounded'
  | 'circle'
  | 'oval'
  | 'polaroid'
  | 'editorial'
  | 'double'
  | 'shadow';

export type CalloutStylePreset =
  | 'classic'
  | 'accent-left'
  | 'filled'
  | 'badge'
  | 'header-bar'
  | 'double-frame'
  | 'bookmark-tab'
  | 'dotted-sheet'
  | 'split-pill'
  | 'minimal-shadow';

export type CalloutVariant =
  // Objectifs & Structuration
  | 'objectif'
  | 'competence'
  | 'prerequis'
  | 'plan-seance'
  | 'prolongement'
  // Savoirs & Cours
  | 'definition'
  | 'retenir'
  | 'regle'
  | 'theoreme'
  | 'formule'
  | 'demonstration'
  | 'vocabulaire'
  // Méthodes & Pratique
  | 'methode'
  | 'exemple'
  | 'experience'
  | 'etude-de-cas'
  | 'astuce'
  | 'conseil-examen'
  | 'checklist'
  // Exercices & Évaluation
  | 'exercice'
  | 'activite'
  | 'qcm'
  | 'correction'
  | 'auto-evaluation'
  // Vigilance, Repères & Synthèse
  | 'important'
  | 'attention'
  | 'erreur'
  | 'remarque'
  | 'saviez-vous'
  | 'chronologie'
  | 'citation'
  | 'memo'
  | 'resume'
  | 'synthese';

export type ShapeKind =
  | 'rectangle'
  | 'square'
  | 'rounded-rect'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'triangle-down'
  | 'diamond'
  | 'trapezoid'
  | 'parallelogram'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'arrow-right'
  | 'arrow-left'
  | 'arrow-double'
  | 'arrow-curved'
  | 'ribbon'
  | 'badge'
  | 'speech-bubble'
  | 'thought-bubble'
  | 'star'
  | 'heart'
  | 'cloud'
  | 'lightning'
  | 'sun'
  | 'moon'
  | 'wave'
  | 'process-box'
  | 'cycle-ring'
  | 'pyramid'
  | 'timeline-node';

export type TablePreset =
  | 'simple'
  | 'academic'
  | 'modern'
  | 'colorful'
  | 'minimal'
  | 'comparative'
  | 'administrative'
  | 'pedagogical';

export type ChartType = 'column' | 'bar' | 'line' | 'pie' | 'donut' | 'area' | 'radar';

export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  sup?: boolean;
  sub?: boolean;
  smallCaps?: boolean;
  textCase?: 'none' | 'upper' | 'lower' | 'title';
  color?: string;
  bgColor?: string;
  fontFamily?: string;
  fontSizePt?: number;
  letterSpacingPt?: number;
  textOutline?: string;
  href?: string;
  footnoteId?: string;
}

export interface TableCell {
  id: string;
  runs: TextRun[];
  colSpan?: number;
  rowSpan?: number;
  bgColor?: string;
  align?: TextAlign;
  bold?: boolean;
}

export interface TableData {
  rows: TableCell[][];
  preset: TablePreset;
  headerRows: number;
  repeatHeader: boolean;
  keepTogether: boolean;
  borderColor: string;
  cellPaddingMm: number;
  columnWidthsPct?: number[];
}

export interface ChartSeries {
  id: string;
  name: string;
  color: string;
  values: number[];
}

export interface ChartData {
  chartType: ChartType;
  title: string;
  labels: string[];
  series: ChartSeries[];
  showLegend: boolean;
  showValues: boolean;
  showGrid: boolean;
}

export interface DrawingPoint {
  x: number; // normalized 0..1 relative to element box
  y: number;
}

export interface DrawingStroke {
  id: string;
  tool: 'pencil' | 'pen' | 'brush' | 'highlighter' | 'line' | 'arrow' | 'connector';
  points: DrawingPoint[];
  color: string;
  widthPt: number;
  opacity: number;
}

export interface StyleDefinition {
  id: string;
  name: string;
  role:
    | 'heading-1'
    | 'heading-2'
    | 'heading-3'
    | 'heading-4'
    | 'subtitle'
    | 'body'
    | 'quote'
    | 'note'
    | 'caption'
    | 'callout'
    | 'secondary'
    | 'bibliography'
    | 'custom';
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  color: string;
  align: TextAlign;
  lineHeight: number;
  spaceBeforeMm: number;
  spaceAfterMm: number;
  firstLineIndentMm: number;
  keepWithNext?: boolean;
  borderLeftColor?: string;
  bgColor?: string;
}

export interface ThemePalette {
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  mutedSurface: string;
  text: string;
  mutedText: string;
  border: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  description: string;
  palette: ThemePalette;
  headingFont: string;
  bodyFont: string;
  calloutStylePreset: CalloutStylePreset;
  tablePreset: TablePreset;
  chapterBannerStyle: 'academic' | 'modern' | 'minimal' | 'editorial' | 'illustrated' | 'colorful';
  separatorStyle: 'line' | 'double' | 'ornament' | 'dots';
}

export interface HeaderFooterSlot {
  enabled: boolean;
  leftText: string;
  centerText: string;
  rightText: string;
  showRule: boolean;
  fontSizePt: number;
  color: string;
}

export interface PageMarginsMm {
  top: number;
  bottom: number;
  inner: number;
  outer: number;
  gutter: number;
}

export type PageDesignCategory =
  | 'minimaliste'
  | 'educatif'
  | 'botanique'
  | 'geometrique'
  | 'classique'
  | 'carnet'
  | 'luxe'
  | 'moderne'
  | 'artistique'
  | 'scientifique'
  | 'architecture'
  | 'voyage';

export type PageDesignCornerStyle =
  | 'none'
  | 'quarter-circle'
  | 'concentric-arc'
  | 'diagonal-wedge'
  | 'double-slash'
  | 'three-dots'
  | 'overlapping-squares'
  | 'soft-wave'
  | 'floral-branch'
  | 'botanical-leaf'
  | 'arabesque-arc'
  | 'bracket-frame'
  | 'chamfer-fold'
  | 'step-corner'
  | 'ribbon-tab'
  | 'sunburst-rays'
  | 'chevron-arrows'
  | 'hexagon-cluster'
  | 'pixel-mosaic'
  | 'ink-splatter'
  | 'arch-dome'
  | 'stitch-border'
  | 'crescent-moon';

export type PageDesignRuleStyle =
  | 'none'
  | 'solid'
  | 'dual-tone'
  | 'dot-ended'
  | 'double-hairline'
  | 'dashed-accent'
  | 'tapered'
  | 'split-center'
  | 'scallop-wave'
  | 'zigzag-tooth'
  | 'morse-cadence'
  | 'thick-thin-step'
  | 'triple-bar';

export type PageDesignSideAccent =
  | 'none'
  | 'top-hook'
  | 'edge-line-dots'
  | 'edge-line-diamonds'
  | 'edge-line-squares'
  | 'edge-hairline'
  | 'edge-ruler-ticks'
  | 'edge-dashed-stitch';

export type PageDesignHeaderBadgeStyle =
  | 'pill-solid'
  | 'pill-outline'
  | 'banner-ribbon'
  | 'underline-title'
  | 'bracketed'
  | 'tag-tab'
  | 'double-rule-title'
  | 'clean-caps'
  | 'hexagon-crest'
  | 'stamp-sealed'
  | 'floating-shadow'
  | 'split-highlight';

export type PageDesignFooterNumberStyle =
  | 'circle-solid'
  | 'pill-solid'
  | 'underline-accent'
  | 'corner-folio'
  | 'bracket-folio'
  | 'dot-folio'
  | 'square-badge'
  | 'diamond-badge'
  | 'minimal-rule'
  | 'hexagon-folio'
  | 'ribbon-folio'
  | 'ring-double'
  | 'bracket-box';

export type PageDesignMotifKind =
  | 'none'
  | 'feather'
  | 'leaf-pair'
  | 'open-book'
  | 'grad-cap'
  | 'star-spark'
  | 'floral-rose'
  | 'diamond-trio'
  | 'compass'
  | 'crown'
  | 'hourglass'
  | 'atom-orbit'
  | 'music-clef'
  | 'anchor'
  | 'sun-moon';

export interface PageDesignConfig {
  enabled: boolean;
  presetId: string;
  name: string;
  category: PageDesignCategory;
  cornerStyle: PageDesignCornerStyle;
  topRuleStyle: PageDesignRuleStyle;
  bottomRuleStyle: PageDesignRuleStyle;
  sideAccent: PageDesignSideAccent;
  headerBadgeStyle: PageDesignHeaderBadgeStyle;
  footerNumberStyle: PageDesignFooterNumberStyle;
  motif: PageDesignMotifKind;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
  headerText: string;
  headerSubtitle?: string;
  headerFontFamily?: string;
  headerFontSizePt?: number;
  headerAlign?: 'center' | 'left' | 'right';
  showPageNumber: boolean;
  evenOddMirror: boolean;
  isCustom?: boolean;
}

export interface Section {
  id: string;
  title: string;
  format: PageFormatKey;
  customWidthMm: number;
  customHeightMm: number;
  orientation: PageOrientation;
  margins: PageMarginsMm;
  bleedMm: number;
  safetyMarginMm: number;
  columns: 1 | 2 | 3;
  columnGapMm: number;
  mirrorMargins: boolean;
  differentFirstPage: boolean;
  differentEvenOdd: boolean;
  startOn: 'any' | 'next' | 'even' | 'odd';
  numberingFormat: NumberingFormat;
  restartNumbering: boolean;
  startPageNumber: number;
  header: HeaderFooterSlot;
  footer: HeaderFooterSlot;
  evenHeader?: HeaderFooterSlot;
  evenFooter?: HeaderFooterSlot;
  backgroundColor: string;
  backgroundPattern?: 'none' | 'dots' | 'grid' | 'lined' | 'parchment';
  pageDesign?: PageDesignConfig;
}

export interface Chapter {
  id: string;
  number: string;
  title: string;
  subtitle?: string;
  objective?: string;
  color: string;
  sectionId: string;
  startBlockId?: string;
  parentId?: string;
  collapsed?: boolean;
}

export type FlowBlockType =
  | 'paragraph'
  | 'heading'
  | 'list-item'
  | 'callout'
  | 'table'
  | 'equation'
  | 'image-inline'
  | 'page-break'
  | 'column-break'
  | 'section-break'
  | 'toc'
  | 'bibliography'
  | 'glossary'
  | 'index';

export type EditorialFamilyId =
  | 'F01'
  | 'F02'
  | 'F03'
  | 'F04'
  | 'F05'
  | 'F06'
  | 'F07'
  | 'F08'
  | 'F09'
  | 'F10';

export type EditorialLayoutVariant =
  | 'standard'
  | 'two-columns'
  | 'asymmetric'
  | 'timeline'
  | 'qcm'
  | 'recipe'
  | 'dialogue'
  | 'family-tree'
  | 'equation-box'
  | 'gallery'
  | 'comparison'
  | 'checklist'
  | 'numbered-steps'
  | 'pull-quote'
  | 'magazine';

export type EditorialBorderVariant =
  | 'none'
  | 'thin'
  | 'thick'
  | 'double'
  | 'dotted'
  | 'dashed'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom';

export type EditorialShadowVariant = 'none' | 'light' | 'medium' | 'strong' | 'inner';

export type EditorialShapeVariant =
  | 'rectangle'
  | 'rounded-rect'
  | 'card'
  | 'pill'
  | 'ellipse'
  | 'asymmetric'
  | 'banner'
  | 'ribbon'
  | 'tag'
  | 'tab'
  | 'sidebar';

export type EditorialBehavior =
  | 'free'
  | 'inline'
  | 'anchor-paragraph'
  | 'anchor-page'
  | 'repeatable'
  | 'reusable'
  | 'locked';

export interface EditorialZoneItem {
  id: string;
  label?: string;
  content: string;
  role?:
    | 'text'
    | 'list'
    | 'meta'
    | 'step'
    | 'speaker'
    | 'option'
    | 'node'
    | 'formula'
    | 'reference'
    | 'image';
  color?: string;
  imageSrc?: string;
  colSpan?: 1 | 2;
}

export interface EditorialStyleOverrides {
  primaryColor?: string;
  secondaryColor?: string;
  bgColor?: string;
  gradientEnabled?: boolean;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngleDeg?: number;
  titleColor?: string;
  textColor?: string;
  borderColor?: string;
  accentColor?: string;
  iconColor?: string;
  bgOpacity?: number;
  shapeVariant?: EditorialShapeVariant;
  borderVariant?: EditorialBorderVariant;
  shadowVariant?: EditorialShadowVariant;
  titleFont?: string;
  bodyFont?: string;
  fontSizePt?: number;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  italic?: boolean;
  underline?: boolean;
  lineHeight?: number;
  letterSpacingPx?: number;
  align?: TextAlign;
  verticalAlign?: 'top' | 'middle' | 'bottom';
  indentMm?: number;
  paddingMm?: number;
  marginBeforeMm?: number;
  marginAfterMm?: number;
  itemGapPx?: number;
  uppercase?: boolean;
  smallCaps?: boolean;
  iconName?: string;
  numberLabel?: string;
  badgeText?: string;
  separatorStyle?: 'none' | 'solid' | 'dashed' | 'dotted' | 'double' | 'ornament';
  cornerOrnament?: 'none' | 'brackets' | 'dots' | 'flourish';
  decorationPattern?: 'none' | 'dots' | 'grid' | 'stripes';
}

export type WorkshopElementKind =
  | 'title'
  | 'subtitle'
  | 'paragraph'
  | 'text'
  | 'image'
  | 'shape'
  | 'line'
  | 'icon'
  | 'table'
  | 'chart'
  | 'equation'
  | 'list'
  | 'numbering'
  | 'badge'
  | 'tag'
  | 'color-zone'
  | 'illustration'
  | 'dynamic-field';

export interface WorkshopDynamicFieldConfig {
  key: string;
  label: string;
  fieldType: 'text' | 'textarea' | 'image' | 'reference';
  required: boolean;
  repeatable: boolean;
  placeholder?: string;
}

export interface WorkshopElementItem {
  id: string;
  kind: WorkshopElementKind;
  name: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  text?: string;
  imageSrc?: string;
  fontSizePt?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: TextAlign;
  color?: string;
  bgColor?: string;
  borderColor?: string;
  borderWidthPx?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusPx?: number;
  opacity?: number;
  rotationDeg?: number;
  locked?: boolean;
  visible?: boolean;
  iconName?: string;
  shapeKind?: ShapeKind;
  zIndex: number;
  fieldConfig?: WorkshopDynamicFieldConfig;
}

export interface CustomEditorialComponentDef {
  id: string;
  name: string;
  description: string;
  familyId: string; // 'custom-...' or 'F01'..'F10'
  widthMm: number;
  heightMm: number;
  bgColor: string;
  borderColor: string;
  borderWidthPx: number;
  borderRadiusPx: number;
  accentColor: string;
  elements: WorkshopElementItem[];
  createdAt: string;
  updatedAt: string;
  isImported?: boolean;
}

export interface CustomEditorialFamily {
  id: string;
  name: string;
  color: string;
  order: number;
  createdAt: string;
}

export interface SavedUserModelPreset {
  id: string;
  componentId: string;
  variant: CalloutVariant;
  name: string;
  description: string;
  stylePreset: CalloutStylePreset;
  layoutVariant: EditorialLayoutVariant;
  defaultTitle: string;
  starterText: string;
  zones?: EditorialZoneItem[];
  columns?: 1 | 2 | 3;
  styleOverrides?: EditorialStyleOverrides;
  createdAt: string;
  isImported?: boolean;
}

export interface PinnedExternalSlot {
  id: string;
  componentId: string;
  variant: CalloutVariant;
  label: string;
  familyLabel: string;
  accentColor: string;
  stylePreset: CalloutStylePreset;
  borderless: boolean;
  defaultBody?: string;
  styleOverrides?: EditorialStyleOverrides;
  customComponentId?: string;
}

export interface CustomComponentInstanceData {
  definitionId: string;
  name: string;
  bgColor: string;
  borderColor: string;
  borderWidthPx: number;
  borderRadiusPx: number;
  accentColor: string;
  elements: WorkshopElementItem[];
  fieldValues: Record<string, string>;
}

export interface FlowBlock {
  id: string;
  sectionId: string;
  chapterId?: string;
  type: FlowBlockType;
  level?: 1 | 2 | 3 | 4;
  styleId: string;
  runs: TextRun[];
  align?: TextAlign;
  lineHeight?: number;
  spaceBeforeMm?: number;
  spaceAfterMm?: number;
  firstLineIndentMm?: number;
  leftIndentMm?: number;
  rightIndentMm?: number;
  keepWithNext?: boolean;
  keepTogether?: boolean;
  paragraphBg?: string;
  paragraphBorder?: {
    color: string;
    widthPt: number;
    style: 'solid' | 'dashed' | 'dotted';
  };
  listType?: 'bullet' | 'decimal' | 'alpha-lower' | 'alpha-upper' | 'roman-upper' | 'custom';
  customBullet?: string;
  callout?: {
    variant: CalloutVariant;
    title: string;
    stylePreset: CalloutStylePreset;
    color?: string;
    fontSizePt?: number;
    fontFamily?: string;
    align?: TextAlign;
    lineHeight?: number;
    borderless?: boolean;
    componentId?: string;
    familyId?: string;
    modelId?: string;
    layoutVariant?: EditorialLayoutVariant;
    zones?: EditorialZoneItem[];
    columns?: 1 | 2 | 3;
    styleOverrides?: EditorialStyleOverrides;
    themeId?: string;
    behavior?: EditorialBehavior;
    footerNote?: string;
    referenceText?: string;
    repeatableAcrossPages?: boolean;
    customComponentData?: CustomComponentInstanceData;
  };
  table?: TableData;
  equation?: {
    latex: string;
    displayMode: boolean;
    numberLabel?: string;
    frameStyle?: EquationFrameStyle;
    color?: string;
    bgColor?: string;
    borderColor?: string;
    fontSizePt?: number;
    align?: 'left' | 'center' | 'right';
    borderRadiusPx?: number;
  };
  image?: {
    src: string;
    alt: string;
    caption?: string;
    widthPct: number;
    frame: ImageFramePreset;
  };
  tocConfig?: {
    title: string;
    maxLevel: 1 | 2 | 3 | 4;
    showPageNumbers: boolean;
    leaderDots: boolean;
    detailed: boolean;
  };
  breakKind?: 'page' | 'column' | 'section-next' | 'section-even' | 'section-odd';
  targetSectionId?: string;
}

export type CanvasElementType =
  | 'text'
  | 'shape'
  | 'image'
  | 'callout'
  | 'custom-component'
  | 'table'
  | 'chart'
  | 'drawing'
  | 'equation'
  | 'barcode'
  | 'icon';

export interface ElementAnimation {
  effect: 'none' | 'fade' | 'slide-up' | 'slide-left' | 'zoom';
  order: number;
  durationMs: number;
}

export interface CanvasElement {
  id: string;
  pageIndex: number; // 0-based projected page or fixed page slot
  pageId: string;
  type: CanvasElementType;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  flipX?: boolean;
  flipY?: boolean;
  zIndex: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  groupId?: string;
  wrapMode: WrapMode;
  anchorType: 'page' | 'block';
  anchorBlockId?: string;
  fillColor?: string;
  fillOpacity?: number;
  strokeColor?: string;
  strokeWidthPt?: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusMm?: number;
  shadow?: {
    blur: number;
    offsetX: number;
    offsetY: number;
    color: string;
  };
  animation?: ElementAnimation;
  textData?: {
    runs: TextRun[];
    align: TextAlign;
    verticalAlign: 'top' | 'middle' | 'bottom';
    paddingMm: number;
    lineHeight: number;
    styleId?: string;
  };
  shapeData?: {
    shapeKind: ShapeKind;
    labelRuns?: TextRun[];
  };
  imageData?: {
    src: string;
    alt: string;
    caption?: string;
    frame: ImageFramePreset;
    crop?: { x: number; y: number; w: number; h: number };
    filters: {
      brightness: number;
      contrast: number;
      saturate: number;
    };
  };
  calloutData?: {
    variant: CalloutVariant;
    title: string;
    runs: TextRun[];
    stylePreset: CalloutStylePreset;
    color?: string;
    fontSizePt?: number;
    fontFamily?: string;
    align?: TextAlign;
    lineHeight?: number;
    componentId?: string;
    familyId?: string;
    modelId?: string;
    layoutVariant?: EditorialLayoutVariant;
    zones?: EditorialZoneItem[];
    columns?: 1 | 2 | 3;
    styleOverrides?: EditorialStyleOverrides;
    themeId?: string;
    behavior?: EditorialBehavior;
    footerNote?: string;
    referenceText?: string;
    repeatableAcrossPages?: boolean;
  };
  customComponentData?: CustomComponentInstanceData;
  tableData?: TableData;
  chartData?: ChartData;
  drawingData?: {
    strokes: DrawingStroke[];
  };
  equationData?: {
    latex: string;
    fontSizePt: number;
    color: string;
    frameStyle?: EquationFrameStyle;
    bgColor?: string;
    borderColor?: string;
    align?: 'left' | 'center' | 'right';
    borderRadiusPx?: number;
  };
  barcodeData?: {
    isbn: string;
    price?: string;
    showText: boolean;
  };
  iconData?: {
    name: string;
    color: string;
    strokeWidth?: number;
  };
}

export interface PageMeta {
  id: string;
  sectionId: string;
  label?: string;
  groupName?: string;
  isStandalone?: boolean;
  isHidden?: boolean;
  isBookmarked?: boolean;
  isFavorite?: boolean;
  hideHeader?: boolean;
  hideFooter?: boolean;
  customBackground?: string;
  transition?: 'none' | 'fade' | 'slide' | 'zoom';
  pageDesignOverride?: Partial<PageDesignConfig>;
}

export type CoverLayoutKind =
  | 'ivory-classical'
  | 'noir-gold-line'
  | 'cobalt-serif'
  | 'midnight-poetic'
  | 'swiss-poster'
  | 'code-slate'
  | 'terracotta-minimal'
  | 'sage-notched'
  | 'burgundy-filigree'
  | 'terracotta-editorial'
  | 'parchment-archival'
  | 'classic-band'
  | 'sidebar-stripe'
  | 'double-frame'
  | 'swiss-minimal'
  | 'diagonal-modern'
  | 'academic-crest'
  | 'school-rounded'
  | 'noir-thriller'
  | 'luxury-gold'
  | 'magazine-pop'
  | 'nature-hero'
  | 'cyber-grid'
  | 'vintage-parchment'
  | 'split-bicolor'
  | 'editorial-clean'
  | 'full-image-cover';

export type BackCoverLayoutKind =
  | 'terracotta-quote'
  | 'midnight-press'
  | 'noir-excerpt'
  | 'parchment-split'
  | 'editorial-minimal';

export type CoverImageLayout = 'contained' | 'full-bleed' | 'pure-image';

export interface CoverDesign {
  enabled: boolean;
  templateId: string;
  layoutKind?: CoverLayoutKind;
  backLayoutKind?: BackCoverLayoutKind;
  title: string;
  subtitle: string;
  author: string;
  publisher: string;
  isbn: string;
  editionLabel: string;
  backBlurb: string;
  backTitle?: string;
  backQuote?: string;
  backAuthorBio?: string;
  backPressQuotes?: string[];
  backPriceLabel?: string;
  backCoverEnabled?: boolean;
  backCoverImageSrc?: string;
  backCoverImageLayout?: CoverImageLayout;
  showBarcode?: boolean;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  bgColor: string;
  fontFamily?: string;
  coverImageSrc?: string;
  coverImageLayout?: CoverImageLayout;
  coverImageOverlayOpacity?: number;
  paperWeightGsm: number;
  coverType: 'paperback' | 'hardcover';
  extraElements: CanvasElement[];
}

export type TocPresetId = 'classic-dots' | 'modern-cards' | 'minimal-rules' | 'two-columns' | 'colored-badges';
export type ForewordPresetId = 'editorial' | 'pedagogical' | 'author-note' | 'minimal';
export type HowToUsePresetId = 'visual-guide' | 'numbered-steps' | 'pictograms' | 'compact';
export type IndexPresetId = 'two-columns' | 'grouped-letters' | 'clean-list';
export type FrontMatterSectionKey = 'toc' | 'foreword' | 'howToUse';

export interface BookTocEntryOverride {
  id: string;
  title: string;
  level: 1 | 2 | 3;
  pageNumber: number;
}

export interface HowToUseStep {
  id: string;
  badge: string;
  title: string;
  description: string;
  color: string;
}

export interface BookIndexCustomEntry {
  id: string;
  term: string;
  pages: string;
}

export interface BookStructureSettings {
  frontOrder: FrontMatterSectionKey[];
  toc: {
    enabled: boolean;
    presetId: TocPresetId;
    title: string;
    maxLevel: 1 | 2 | 3;
    showPageNumbers: boolean;
    leaderDots: boolean;
    accentColor?: string;
    customEntries?: BookTocEntryOverride[];
  };
  foreword: {
    enabled: boolean;
    presetId: ForewordPresetId;
    title: string;
    subtitle: string;
    body: string;
    signature: string;
  };
  howToUse: {
    enabled: boolean;
    presetId: HowToUsePresetId;
    title: string;
    intro: string;
    items: HowToUseStep[];
  };
  index: {
    enabled: boolean;
    presetId: IndexPresetId;
    title: string;
    columns: 1 | 2;
    placeAfterBook: boolean;
    customEntries?: BookIndexCustomEntry[];
  };
}

export interface ImportedPdfBook {
  fileName: string;
  dataBase64: string;
  pageCount: number;
  detectedToc: BookTocEntryOverride[];
  useImportedPagesInPdf: boolean;
}

export interface FootnoteItem {
  id: string;
  number: number;
  text: string;
  blockId: string;
}

export interface BibliographyEntry {
  id: string;
  key: string;
  author: string;
  title: string;
  year: string;
  publisher?: string;
  url?: string;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  definition: string;
}

export interface CommentItem {
  id: string;
  pageId: string;
  blockId?: string;
  author: string;
  createdAt: string;
  text: string;
  resolved: boolean;
  replies: { id: string; author: string; createdAt: string; text: string }[];
}

export interface DocumentSnapshot {
  id: string;
  label: string;
  createdAt: string;
  wordCount: number;
  pageCount: number;
  serializedDocument: string;
}

export interface NumberingSettings {
  chapters: NumberingFormat;
  figuresPrefix: string;
  tablesPrefix: string;
  exercisesPrefix: string;
  equationsPrefix: string;
}

export interface BookPalette {
  primary: string;
  secondary: string;
  accent: string;
  softSurface: string;
}

export interface MasterPageTemplate {
  id: string;
  name: string;
  createdAt: string;
  hideHeader?: boolean;
  hideFooter?: boolean;
  customBackground?: string;
  pageDesignOverride?: Partial<PageDesignConfig>;
  elements: CanvasElement[];
}

export type EquationFrameStyle = 'none' | 'subtle' | 'bordered' | 'tinted' | 'accent-left' | 'double';

export interface EquationStyleConfig {
  frameStyle?: EquationFrameStyle;
  color?: string;
  bgColor?: string;
  borderColor?: string;
  fontSizePt?: number;
  align?: 'left' | 'center' | 'right';
}

export interface BookDocument {
  id: string;
  version: number;
  title: string;
  subtitle: string;
  author: string;
  publisher: string;
  isbn: string;
  language: string;
  category: ProjectCategory;
  status: ProjectStatus;
  isFavorite: boolean;
  isShared: boolean;
  createdAt: string;
  updatedAt: string;
  themeId: string;
  bookPalette?: BookPalette;
  equationStyle?: EquationStyleConfig;
  masterPages?: MasterPageTemplate[];
  footnotePlacement?: 'bottom' | 'margin';
  styles: Record<string, StyleDefinition>;
  sections: Section[];
  chapters: Chapter[];
  flow: FlowBlock[];
  pageMetas: PageMeta[];
  elements: CanvasElement[];
  cover: CoverDesign;
  bookStructure?: BookStructureSettings;
  importedPdf?: ImportedPdfBook;
  footnotes: FootnoteItem[];
  bibliography: BibliographyEntry[];
  glossary: GlossaryEntry[];
  comments: CommentItem[];
  numbering: NumberingSettings;
  snapshots: DocumentSnapshot[];
  wordGoal?: number;
}

export interface LibraryAsset {
  id: string;
  name: string;
  kind: 'image' | 'callout' | 'shape' | 'template-page' | 'palette' | 'diagram';
  category: string;
  favorite: boolean;
  createdAt: string;
  payload: unknown;
}

export interface UIPreferences {
  uiTheme: 'light' | 'dark';
  accentColor: string;
  unit: 'mm' | 'cm' | 'pt';
  showRulers: boolean;
  showGrid: boolean;
  gridStepMm: number;
  snapToGrid: boolean;
  snapToGuides: boolean;
  showMargins: boolean;
  showSafetyZone: boolean;
  showBleed: boolean;
  showPreflightOverlay?: boolean;
  guides?: {
    xMm: number[];
    yMm: number[];
  };
  viewMode: 'single' | 'facing' | 'grid' | 'flow';
  zoom: number;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  leftPanelWidthPx: number;
  rightPanelWidthPx: number;
  autoSaveIntervalMs: number;
  favoriteFonts: string[];
  favoritePageDesignIds?: string[];
  recentPageDesignIds?: string[];
  aiEndpoint?: string;
  aiApiKey?: string;
  aiModel?: string;
}
