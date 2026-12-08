import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  Grid,
  Image as ImageIcon,
  Layers,
  Lock,
  Magnet,
  Plus,
  Ruler,
  Save,
  Trash2,
  Unlock,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CustomComponentInstanceData,
  CustomEditorialComponentDef,
  CustomEditorialFamily,
  ShapeKind,
  TextAlign,
  WorkshopElementItem,
  WorkshopElementKind,
} from '../../core/model/types';
import { createId } from '../../core/model/defaults';
import {
  deleteCustomFamily,
  exportEditorialPackJson,
  importEditorialPackJson,
  loadEditorialLibraryState,
  reorderCustomFamily,
  saveCustomComponentDef,
  upsertCustomFamily,
} from '../../core/storage/editorialLibraryStorage';
import { filterIcons, getLucideIconComponent } from '../../core/editorial/iconLibrary';
import { useBookStudio } from '../../state/useBookStudio';
import { FontSelect } from '../components/FontSelect';
import { ShapeSvgRenderer } from '../components/ElementRenderers';

const WORKSHOP_PALETTE: {
  kind: WorkshopElementKind;
  label: string;
  defaultW: number;
  defaultH: number;
  sampleText: string;
}[] = [
  { kind: 'title', label: 'Titre', defaultW: 70, defaultH: 14, sampleText: 'Titre du bloc' },
  { kind: 'subtitle', label: 'Sous-titre', defaultW: 65, defaultH: 11, sampleText: 'Sous-titre explicatif' },
  { kind: 'paragraph', label: 'Paragraphe', defaultW: 88, defaultH: 30, sampleText: 'Contenu principal structuré pour le lecteur.' },
  { kind: 'text', label: 'Zone de texte', defaultW: 56, defaultH: 20, sampleText: 'Texte libre' },
  { kind: 'dynamic-field', label: 'Champ dynamique', defaultW: 60, defaultH: 18, sampleText: 'Valeur à compléter' },
  { kind: 'image', label: 'Image', defaultW: 36, defaultH: 42, sampleText: '' },
  { kind: 'illustration', label: 'Illustration', defaultW: 32, defaultH: 36, sampleText: '' },
  { kind: 'shape', label: 'Forme', defaultW: 34, defaultH: 28, sampleText: '' },
  { kind: 'color-zone', label: 'Zone colorée', defaultW: 92, defaultH: 22, sampleText: '' },
  { kind: 'line', label: 'Ligne / Filet', defaultW: 88, defaultH: 4, sampleText: '' },
  { kind: 'icon', label: 'Icône', defaultW: 12, defaultH: 18, sampleText: '' },
  { kind: 'badge', label: 'Badge', defaultW: 26, defaultH: 11, sampleText: 'ESSENTIEL' },
  { kind: 'tag', label: 'Étiquette / Tag', defaultW: 24, defaultH: 10, sampleText: 'NIVEAU 1' },
  { kind: 'numbering', label: 'Numérotation', defaultW: 12, defaultH: 14, sampleText: '01' },
  { kind: 'list', label: 'Liste', defaultW: 72, defaultH: 30, sampleText: '• Point 1\n• Point 2\n• Point 3' },
  { kind: 'table', label: 'Tableau', defaultW: 75, defaultH: 34, sampleText: 'Critère | Détail\nA | Valeur 1\nB | Valeur 2' },
  { kind: 'chart', label: 'Graphique', defaultW: 48, defaultH: 36, sampleText: 'Indicateurs' },
  { kind: 'equation', label: 'Équation', defaultW: 64, defaultH: 18, sampleText: 'E = m · c²' },
];

const STARTER_TEMPLATES: {
  id: string;
  label: string;
  build: (accent: string) => {
    name: string;
    description: string;
    elements: WorkshopElementItem[];
  };
}[] = [
  {
    id: 'blank',
    label: 'Canevas vide',
    build: () => ({
      name: 'Mon nouveau bloc éditorial',
      description: 'Composant personnalisé conçu dans l’Atelier',
      elements: [],
    }),
  },
  {
    id: 'definition-exemple',
    label: 'Définition + Exemple',
    build: (accent) => ({
      name: 'Fiche Définition & Exemple',
      description: 'Titre dynamique, badge et deux zones complémentaires',
      elements: [
        {
          id: 'w_bg',
          kind: 'color-zone',
          name: 'Bandeau haut',
          xPct: 0,
          yPct: 0,
          wPct: 100,
          hPct: 22,
          bgColor: `${accent}18`,
          borderColor: accent,
          borderWidthPx: 0,
          shapeKind: 'rectangle',
          zIndex: 1,
          visible: true,
        },
        {
          id: 'w_badge',
          kind: 'badge',
          name: 'Badge',
          xPct: 4,
          yPct: 5,
          wPct: 24,
          hPct: 12,
          text: 'DÉFINITION',
          bgColor: accent,
          color: '#FFFFFF',
          fontSizePt: 8.5,
          bold: true,
          zIndex: 2,
          visible: true,
        },
        {
          id: 'w_title',
          kind: 'dynamic-field',
          name: 'Titre notion',
          xPct: 30,
          yPct: 5,
          wPct: 66,
          hPct: 13,
          text: 'Notion fondamentale',
          fontSizePt: 11,
          bold: true,
          color: accent,
          zIndex: 3,
          visible: true,
          fieldConfig: {
            key: 'titre_notion',
            label: 'Titre de la notion',
            fieldType: 'text',
            required: true,
            repeatable: false,
            placeholder: 'Ex. Photosynthèse',
          },
        },
        {
          id: 'w_body',
          kind: 'dynamic-field',
          name: 'Énoncé',
          xPct: 4,
          yPct: 28,
          wPct: 92,
          hPct: 34,
          text: 'Formulation rigoureuse et concise de la notion.',
          fontSizePt: 10,
          color: '#1E293B',
          zIndex: 4,
          visible: true,
          fieldConfig: {
            key: 'enonce',
            label: 'Énoncé principal',
            fieldType: 'textarea',
            required: true,
            repeatable: false,
            placeholder: 'Saisir l’énoncé…',
          },
        },
        {
          id: 'w_ex',
          kind: 'dynamic-field',
          name: 'Exemple concret',
          xPct: 4,
          yPct: 66,
          wPct: 92,
          hPct: 28,
          text: 'Exemple : illustration immédiate pour fixer la compréhension.',
          fontSizePt: 9.5,
          italic: true,
          color: '#334155',
          bgColor: '#F8FAFC',
          borderColor: '#CBD5E1',
          borderWidthPx: 1,
          borderRadiusPx: 6,
          zIndex: 5,
          visible: true,
          fieldConfig: {
            key: 'exemple',
            label: 'Exemple d’application',
            fieldType: 'textarea',
            required: false,
            repeatable: false,
          },
        },
      ],
    }),
  },
  {
    id: 'verset-ref',
    label: 'Citation / Verset & Référence',
    build: () => ({
      name: 'Encadré Citation & Source',
      description: 'Composition élégante avec ornement, texte centré et référence dynamique',
      elements: [
        {
          id: 'vr_ico',
          kind: 'icon',
          name: 'Ornement',
          xPct: 45,
          yPct: 6,
          wPct: 10,
          hPct: 16,
          iconName: 'Quote',
          color: '#854D0E',
          zIndex: 1,
          visible: true,
        },
        {
          id: 'vr_txt',
          kind: 'dynamic-field',
          name: 'Texte cité',
          xPct: 8,
          yPct: 26,
          wPct: 84,
          hPct: 44,
          text: '« Le savoir véritable éclaire la conduite et élève l’esprit. »',
          fontSizePt: 11,
          italic: true,
          align: 'center',
          color: '#292524',
          zIndex: 2,
          visible: true,
          fieldConfig: {
            key: 'citation',
            label: 'Texte ou verset',
            fieldType: 'textarea',
            required: true,
            repeatable: false,
          },
        },
        {
          id: 'vr_line',
          kind: 'line',
          name: 'Filet',
          xPct: 28,
          yPct: 74,
          wPct: 44,
          hPct: 3,
          bgColor: '#B4833E',
          zIndex: 3,
          visible: true,
        },
        {
          id: 'vr_ref',
          kind: 'dynamic-field',
          name: 'Référence',
          xPct: 14,
          yPct: 80,
          wPct: 72,
          hPct: 14,
          text: 'Référence précise — Chapitre, section ou verset',
          fontSizePt: 9,
          bold: true,
          align: 'center',
          color: '#854D0E',
          zIndex: 4,
          visible: true,
          fieldConfig: {
            key: 'reference',
            label: 'Source / Référence',
            fieldType: 'reference',
            required: false,
            repeatable: false,
          },
        },
      ],
    }),
  },
];

function downloadJson(filename: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const EditorialWorkshopModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    doc,
    layout,
    activePageIndex,
    editingWorkshopComponentId,
    addCanvasElement,
    showToast,
  } = useBookStudio();

  const initialState = useMemo(() => loadEditorialLibraryState(), []);
  const existingDef = useMemo(
    () =>
      editingWorkshopComponentId
        ? initialState.customComponents.find((c) => c.id === editingWorkshopComponentId) ?? null
        : null,
    [editingWorkshopComponentId, initialState.customComponents]
  );

  const [families, setFamilies] = useState<CustomEditorialFamily[]>(initialState.customFamilies);
  const [compId] = useState<string>(() => existingDef?.id ?? `cust_${Date.now()}`);
  const [name, setName] = useState<string>(() => existingDef?.name ?? 'Mon nouveau bloc éditorial');
  const [description, setDescription] = useState<string>(
    () => existingDef?.description ?? 'Composant personnalisé conçu dans l’Atelier'
  );
  const [familyId, setFamilyId] = useState<string>(
    () => existingDef?.familyId ?? initialState.customFamilies[0]?.id ?? 'custom-perso'
  );
  const [widthMm, setWidthMm] = useState<number>(() => existingDef?.widthMm ?? 145);
  const [heightMm, setHeightMm] = useState<number>(() => existingDef?.heightMm ?? 58);
  const [bgColor, setBgColor] = useState<string>(() => existingDef?.bgColor ?? '#FFFFFF');
  const [borderColor, setBorderColor] = useState<string>(() => existingDef?.borderColor ?? '#CBD5E1');
  const [borderWidthPx, setBorderWidthPx] = useState<number>(() => existingDef?.borderWidthPx ?? 1);
  const [borderRadiusPx, setBorderRadiusPx] = useState<number>(() => existingDef?.borderRadiusPx ?? 10);
  const [accentColor, setAccentColor] = useState<string>(() => existingDef?.accentColor ?? '#4F46E5');
  const [elements, setElements] = useState<WorkshopElementItem[]>(
    () => existingDef?.elements.map((e) => ({ ...e })) ?? []
  );

  const [selectedElId, setSelectedElId] = useState<string | null>(() => existingDef?.elements[0]?.id ?? null);
  const [rightPanelTab, setRightPanelTab] = useState<'props' | 'layers' | 'container'>('props');
  const [zoom, setZoom] = useState<number>(1);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showRulers, setShowRulers] = useState<boolean>(true);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [activeGuideX, setActiveGuideX] = useState<number | null>(null);
  const [activeGuideY, setActiveGuideY] = useState<number | null>(null);

  const [manageFamiliesOpen, setManageFamiliesOpen] = useState<boolean>(false);
  const [newFamilyName, setNewFamilyName] = useState<string>('');
  const [newFamilyColor, setNewFamilyColor] = useState<string>('#4F46E5');
  const [iconSearch, setIconSearch] = useState<string>('');
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const selectedElement = useMemo(
    () => elements.find((e) => e.id === selectedElId) ?? null,
    [elements, selectedElId]
  );

  const iconChoices = useMemo(() => filterIcons(iconSearch, 'all').slice(0, 18), [iconSearch]);

  const buildElement = (kind: WorkshopElementKind, xPct = 10, yPct = 14): WorkshopElementItem => {
    const spec = WORKSHOP_PALETTE.find((p) => p.kind === kind) ?? WORKSHOP_PALETTE[3];
    const id = createId('wel');
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const isDynamic = kind === 'dynamic-field';
    return {
      id,
      kind,
      name: spec.label,
      xPct: Math.max(0, Math.min(100 - spec.defaultW, Math.round(xPct))),
      yPct: Math.max(0, Math.min(100 - spec.defaultH, Math.round(yPct))),
      wPct: spec.defaultW,
      hPct: spec.defaultH,
      text: spec.sampleText,
      fontSizePt: kind === 'title' ? 12 : kind === 'subtitle' ? 10 : 9.5,
      fontFamily: kind === 'title' ? 'Merriweather' : 'Open Sans',
      bold: kind === 'title' || kind === 'badge' || kind === 'tag' || kind === 'numbering',
      italic: kind === 'subtitle',
      align: kind === 'badge' || kind === 'tag' || kind === 'numbering' || kind === 'equation' ? 'center' : 'left',
      color: kind === 'badge' || kind === 'tag' || kind === 'numbering' ? '#FFFFFF' : '#1E293B',
      bgColor:
        kind === 'badge' || kind === 'numbering'
          ? accentColor
          : kind === 'tag'
            ? '#0F766E'
            : kind === 'color-zone'
              ? `${accentColor}1E`
              : kind === 'line'
                ? accentColor
                : 'transparent',
      borderColor: kind === 'shape' || kind === 'color-zone' ? accentColor : '#CBD5E1',
      borderWidthPx: kind === 'shape' ? 1.5 : 0,
      borderStyle: 'solid',
      borderRadiusPx: kind === 'badge' || kind === 'tag' || kind === 'numbering' ? 99 : 4,
      opacity: 1,
      rotationDeg: 0,
      locked: false,
      visible: true,
      iconName: kind === 'icon' ? 'Sparkles' : undefined,
      shapeKind: kind === 'shape' || kind === 'color-zone' ? 'rounded-rect' : undefined,
      zIndex: maxZ + 1,
      fieldConfig: isDynamic
        ? {
            key: `champ_${elements.length + 1}`,
            label: `Champ ${elements.length + 1}`,
            fieldType: 'text',
            required: false,
            repeatable: false,
            placeholder: 'Saisir votre texte…',
          }
        : undefined,
    };
  };

  const addWorkshopElement = (kind: WorkshopElementKind, xPct?: number, yPct?: number) => {
    const offset = (elements.length % 5) * 4;
    const el = buildElement(kind, xPct ?? 8 + offset, yPct ?? 12 + offset);
    setElements((prev) => [...prev, el]);
    setSelectedElId(el.id);
    setRightPanelTab('props');
  };

  const updateEl = (id: string, patch: Partial<WorkshopElementItem>) => {
    setElements((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const deleteEl = (id: string) => {
    setElements((prev) => prev.filter((e) => e.id !== id));
    if (selectedElId === id) setSelectedElId(null);
  };

  const duplicateEl = (id: string) => {
    const src = elements.find((e) => e.id === id);
    if (!src) return;
    const copy: WorkshopElementItem = {
      ...structuredClone(src),
      id: createId('wel'),
      name: `${src.name} (copie)`,
      xPct: Math.min(90, src.xPct + 4),
      yPct: Math.min(90, src.yPct + 4),
      zIndex: elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1,
    };
    setElements((prev) => [...prev, copy]);
    setSelectedElId(copy.id);
  };

  const reorderElZ = (id: string, dir: 'up' | 'down') => {
    const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
    const idx = sorted.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const tmp = sorted[idx];
    sorted[idx] = sorted[swapIdx];
    sorted[swapIdx] = tmp;
    setElements(sorted.map((item, i) => ({ ...item, zIndex: i + 1 })));
  };

  const startDragMove = (e: React.PointerEvent, item: WorkshopElementItem) => {
    if (item.locked) {
      setSelectedElId(item.id);
      return;
    }
    e.stopPropagation();
    setSelectedElId(item.id);
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = item.xPct;
    const origY = item.yPct;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / Math.max(1, rect.width)) * 100;
      const dyPct = ((ev.clientY - startY) / Math.max(1, rect.height)) * 100;
      let nextX = Math.max(0, Math.min(100 - item.wPct, origX + dxPct));
      let nextY = Math.max(0, Math.min(100 - item.hPct, origY + dyPct));
      let gx: number | null = null;
      let gy: number | null = null;

      if (snapEnabled) {
        const centerX = nextX + item.wPct / 2;
        if (Math.abs(centerX - 50) < 2.2) {
          nextX = 50 - item.wPct / 2;
          gx = 50;
        } else {
          nextX = Math.round(nextX);
        }
        const centerY = nextY + item.hPct / 2;
        if (Math.abs(centerY - 50) < 2.2) {
          nextY = 50 - item.hPct / 2;
          gy = 50;
        } else {
          nextY = Math.round(nextY);
        }
      }
      setActiveGuideX(gx);
      setActiveGuideY(gy);
      updateEl(item.id, { xPct: Number(nextX.toFixed(1)), yPct: Number(nextY.toFixed(1)) });
    };

    const onUp = () => {
      setActiveGuideX(null);
      setActiveGuideY(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (e: React.PointerEvent, item: WorkshopElementItem) => {
    if (item.locked) return;
    e.stopPropagation();
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = item.wPct;
    const origH = item.hPct;

    const onMove = (ev: PointerEvent) => {
      const dw = ((ev.clientX - startX) / Math.max(1, rect.width)) * 100;
      const dh = ((ev.clientY - startY) / Math.max(1, rect.height)) * 100;
      const nextW = Math.max(6, Math.min(100 - item.xPct, origW + dw));
      const nextH = Math.max(4, Math.min(100 - item.yPct, origH + dh));
      updateEl(item.id, {
        wPct: Number(nextW.toFixed(1)),
        hPct: Number(nextH.toFixed(1)),
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const buildComponentDef = (): CustomEditorialComponentDef => ({
    id: compId,
    name: name.trim() || 'Mon composant éditorial',
    description: description.trim() || 'Composant personnalisé',
    familyId,
    widthMm,
    heightMm,
    bgColor,
    borderColor,
    borderWidthPx,
    borderRadiusPx,
    accentColor,
    elements,
    createdAt: existingDef?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const handleSaveComponent = (): CustomEditorialComponentDef => {
    const def = buildComponentDef();
    saveCustomComponentDef(def);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
    showToast(`Composant « ${def.name} » enregistré dans Mes créations`);
    return def;
  };

  const handleSaveAndInsert = () => {
    const def = handleSaveComponent();
    const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
    const fieldValues: Record<string, string> = {};
    for (const item of def.elements) {
      if (item.fieldConfig?.key) {
        fieldValues[item.fieldConfig.key] = item.text || '';
      }
    }
    const instance: CustomComponentInstanceData = {
      definitionId: def.id,
      name: def.name,
      bgColor: def.bgColor,
      borderColor: def.borderColor,
      borderWidthPx: def.borderWidthPx,
      borderRadiusPx: def.borderRadiusPx,
      accentColor: def.accentColor,
      elements: def.elements.map((e) => ({ ...e })),
      fieldValues,
    };

    addCanvasElement(
      {
        id: createId('cmp'),
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'custom-component',
        layerName: def.name,
        xMm: 24 + ((activePage?.elements.length ?? 0) % 3) * 6,
        yMm: 44 + ((activePage?.elements.length ?? 0) % 5) * 14,
        widthMm: Math.max(40, Math.min(180, def.widthMm)),
        heightMm: Math.max(20, Math.min(200, def.heightMm)),
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        customComponentData: instance,
      },
      `Atelier : ${def.name}`
    );
    showToast(`Composant « ${def.name} » inséré sur la page`);
    onClose();
  };

  const handleAddFamily = () => {
    if (!newFamilyName.trim()) return;
    const fam: CustomEditorialFamily = {
      id: `custom-${Date.now()}`,
      name: newFamilyName.trim(),
      color: newFamilyColor,
      order: families.length + 1,
      createdAt: new Date().toISOString(),
    };
    const nextState = upsertCustomFamily(fam);
    setFamilies(nextState.customFamilies);
    setFamilyId(fam.id);
    setNewFamilyName('');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = importEditorialPackJson(await file.text());
      setFamilies(res.state.customFamilies);
      if (res.state.customComponents[0]) {
        const c = res.state.customComponents[0];
        setName(c.name);
        setDescription(c.description);
        setElements(c.elements.map((el) => ({ ...el })));
        setBgColor(c.bgColor);
        setBorderColor(c.borderColor);
        setBorderWidthPx(c.borderWidthPx);
        setBorderRadiusPx(c.borderRadiusPx);
        setAccentColor(c.accentColor);
      }
      showToast(`${res.importedComponentsCount} composant(s) importé(s)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur import JSON');
    }
    e.target.value = '';
  };

  const boardPxW = Math.round(widthMm * 3.4 * zoom);
  const boardPxH = Math.round(heightMm * 3.4 * zoom);

  const renderWorkshopElementPreview = (item: WorkshopElementItem) => {
    if (item.kind === 'line') {
      return (
        <div
          className="w-full h-1 my-auto rounded-full"
          style={{ backgroundColor: item.bgColor || item.borderColor || accentColor }}
        />
      );
    }
    if (item.kind === 'icon') {
      const IconC = getLucideIconComponent(item.iconName || 'Sparkles');
      return (
        <div className="w-full h-full flex items-center justify-center">
          <IconC className="w-full h-full max-w-[32px] max-h-[32px]" style={{ color: item.color || accentColor }} />
        </div>
      );
    }
    if (item.kind === 'shape' || item.kind === 'color-zone') {
      return (
        <ShapeSvgRenderer
          kind={item.shapeKind || 'rounded-rect'}
          fill={item.bgColor || `${accentColor}22`}
          fillOpacity={item.opacity ?? 1}
          stroke={item.borderColor || accentColor}
          strokeWidthPt={item.borderWidthPx ?? 1}
        />
      );
    }
    if (item.kind === 'image' || item.kind === 'illustration') {
      return (
        <div className="w-full h-full rounded border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center overflow-hidden">
          {item.imageSrc || (item.text && item.text.startsWith('data:')) ? (
            <img src={item.imageSrc || item.text} alt={item.name} className="w-full h-full object-cover" />
          ) : (
            <>
              <ImageIcon className="w-4 h-4 text-slate-400" />
              <span className="text-[9px] text-slate-400">{item.name}</span>
            </>
          )}
        </div>
      );
    }
    if (item.kind === 'badge' || item.kind === 'tag' || item.kind === 'numbering') {
      return (
        <div
          className="w-full h-full flex items-center justify-center px-2 rounded-full font-bold truncate"
          style={{
            backgroundColor: item.bgColor || accentColor,
            color: item.color || '#FFFFFF',
            fontSize: `${item.fontSizePt ?? 9}pt`,
          }}
        >
          {item.text || item.name}
        </div>
      );
    }
    if (item.kind === 'chart') {
      return (
        <div className="w-full h-full rounded border border-slate-200 bg-white p-1.5 flex items-end gap-1">
          {[40, 75, 55, 90].map((h, i) => (
            <div key={i} className="flex-1 rounded-t" style={{ height: `${h}%`, backgroundColor: i % 2 === 0 ? accentColor : '#0EA5E9' }} />
          ))}
        </div>
      );
    }
    return (
      <div
        className="w-full h-full overflow-hidden whitespace-pre-wrap relative"
        style={{
          color: item.color || '#1E293B',
          backgroundColor: item.bgColor || 'transparent',
          fontSize: `${item.fontSizePt ?? 10}pt`,
          fontFamily: item.fontFamily,
          fontWeight: item.bold ? 700 : undefined,
          fontStyle: item.italic ? 'italic' : undefined,
          textDecoration: item.underline ? 'underline' : undefined,
          textAlign: item.align || 'left',
          border: item.borderWidthPx ? `${item.borderWidthPx}px ${item.borderStyle || 'solid'} ${item.borderColor || borderColor}` : undefined,
          borderRadius: item.borderRadiusPx ? `${item.borderRadiusPx}px` : undefined,
          padding: '2px 4px',
        }}
      >
        {item.fieldConfig && (
          <span className="inline-block mr-1 px-1 py-0.2 rounded bg-indigo-100 text-indigo-700 text-[8px] font-bold uppercase align-middle">
            {item.fieldConfig.label}
          </span>
        )}
        {item.text || item.fieldConfig?.placeholder || item.name}
      </div>
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-[55] bs-win-backdrop flex items-center justify-center p-2 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Atelier de création éditoriale"
    >
      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportJson}
        className="hidden"
      />

      <div className="bs-win-card rounded-[9px] w-full max-w-7xl h-[92vh] max-h-[880px] flex flex-col overflow-hidden">
        {/* Barre supérieure */}
        <div className="px-4 py-2.5 border-b border-[var(--bs-border)] bs-win-header flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Wand2 className="w-4 h-4 text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[var(--bs-text)] truncate">
                Atelier de création éditoriale
              </h2>
              <p className="text-[10.5px] text-[var(--bs-muted)] truncate">
                Concevez vos propres blocs réutilisables avec champs dynamiques et calques
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              type="text"
              aria-label="Nom du composant personnalisé"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nom du composant…"
              className="w-48 px-2.5 py-1 rounded-[6px] bs-win-inset text-xs font-semibold outline-none"
            />

            <select
              aria-label="Famille de destination"
              value={familyId}
              onChange={(e) => setFamilyId(e.target.value)}
              className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs"
            >
              {families.map((fam) => (
                <option key={fam.id} value={fam.id}>
                  {fam.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setManageFamiliesOpen((v) => !v)}
              title="Créer, renommer ou réorganiser vos familles"
              className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[11px] flex items-center gap-1"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Familles</span>
            </button>

            <div className="flex items-center gap-1 border border-[var(--bs-border)] rounded-[6px] px-1.5 py-0.5 bg-[var(--bs-surface)] text-[11px]">
              <button type="button" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))} title="Dézoomer">
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center tabular-nums font-semibold">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))} title="Zoomer">
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowRulers((v) => !v)}
              title="Afficher / masquer les règles (mm)"
              className={`p-1.5 rounded-[5px] border text-xs ${showRulers ? 'bg-blue-600 text-white border-blue-600' : 'border-[var(--bs-border)]'}`}
            >
              <Ruler className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              title="Afficher / masquer la grille"
              className={`p-1.5 rounded-[5px] border text-xs ${showGrid ? 'bg-blue-600 text-white border-blue-600' : 'border-[var(--bs-border)]'}`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSnapEnabled((v) => !v)}
              title="Aimantation & guides d’alignement"
              className={`p-1.5 rounded-[5px] border text-xs ${snapEnabled ? 'bg-blue-600 text-white border-blue-600' : 'border-[var(--bs-border)]'}`}
            >
              <Magnet className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => importRef.current?.click()}
              title="Importer un composant JSON"
              className="p-1.5 rounded-[5px] border border-[var(--bs-border)] hover:border-blue-500"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                downloadJson(
                  `${name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`,
                  exportEditorialPackJson({ customComponents: [buildComponentDef()], savedModels: [] })
                )
              }
              title="Exporter ce composant en JSON"
              className="p-1.5 rounded-[5px] border border-[var(--bs-border)] hover:border-blue-500"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleSaveComponent}
              className="px-3 py-1 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
            >
              {savedFeedback ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>{savedFeedback ? 'Enregistré' : 'Enregistrer'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAndInsert}
              className="px-3 py-1 rounded-[6px] bs-edit-primary text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Insérer sur la page</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’atelier"
              className="p-1.5 rounded-[5px] hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Gestionnaire de familles personnalisées */}
        {manageFamiliesOpen && (
          <div className="px-4 py-2.5 border-b border-[var(--bs-border)] bg-indigo-50/60 dark:bg-indigo-950/30 flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newFamilyName}
                onChange={(e) => setNewFamilyName(e.target.value)}
                placeholder="Nouvelle famille…"
                className="px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
              />
              <input
                type="color"
                value={newFamilyColor}
                onChange={(e) => setNewFamilyColor(e.target.value)}
                className="w-6 h-6 border-0 bg-transparent cursor-pointer"
              />
              <button
                type="button"
                onClick={handleAddFamily}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold"
              >
                Ajouter famille
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 flex-1">
              {families.map((fam) => (
                <div
                  key={fam.id}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: fam.color }} />
                  <input
                    type="text"
                    value={fam.name}
                    onChange={(e) => {
                      const next = upsertCustomFamily({ ...fam, name: e.target.value });
                      setFamilies(next.customFamilies);
                    }}
                    className="w-36 bg-transparent text-[11px] font-medium outline-none"
                  />
                  <button
                    type="button"
                    title="Monter"
                    onClick={() => setFamilies(reorderCustomFamily(fam.id, 'up').customFamilies)}
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Descendre"
                    onClick={() => setFamilies(reorderCustomFamily(fam.id, 'down').customFamilies)}
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  {families.length > 1 && (
                    <button
                      type="button"
                      title="Supprimer famille"
                      onClick={() => {
                        const next = deleteCustomFamily(fam.id);
                        setFamilies(next.customFamilies);
                        if (familyId === fam.id) setFamilyId(next.customFamilies[0].id);
                      }}
                      className="text-rose-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Corps principal en 3 colonnes */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[232px_1fr_290px] overflow-hidden">
          {/* Palette de composants (18 briques) */}
          <div className="border-r border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/30 flex flex-col min-h-0">
            <div className="p-2.5 border-b border-[var(--bs-border)] space-y-1.5 shrink-0">
              <div className="text-[10px] font-bold uppercase text-[var(--bs-muted)]">
                Modèles de départ
              </div>
              <div className="flex flex-wrap gap-1">
                {STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const built = tpl.build(accentColor);
                      setName(built.name);
                      setDescription(built.description);
                      setElements(built.elements);
                      setSelectedElId(built.elements[0]?.id ?? null);
                    }}
                    className="px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-indigo-500 text-[10.5px] font-medium"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-2.5 flex-1 min-h-0 overflow-y-auto space-y-2">
              <div className="text-[10px] font-bold uppercase text-[var(--bs-muted)]">
                Éléments (cliquer ou glisser)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WORKSHOP_PALETTE.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-bs-workshop-kind', item.kind);
                    }}
                    onClick={() => addWorkshopElement(item.kind)}
                    className="px-2 py-1.5 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-indigo-500 text-[11px] font-medium text-left truncate flex items-center gap-1 transition"
                    title={`Ajouter : ${item.label}`}
                  >
                    <Plus className="w-3 h-3 text-indigo-600 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Canevas central interactif */}
          <div className="flex-1 min-h-0 overflow-auto bg-[var(--bs-canvas)] flex items-center justify-center p-6 relative">
            <div className="relative">
              {showRulers && (
                <>
                  <div
                    className="h-5 mb-1 flex items-center justify-between px-1 text-[9px] font-mono text-[var(--bs-muted)] bg-[var(--bs-surface)] border border-[var(--bs-border)] rounded-t"
                    style={{ width: `${boardPxW}px` }}
                  >
                    <span>0 mm</span>
                    <span>{Math.round(widthMm / 2)} mm</span>
                    <span>{widthMm} mm</span>
                  </div>
                </>
              )}

              <div
                ref={boardRef}
                onClick={() => setSelectedElId(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const kind = e.dataTransfer.getData('application/x-bs-workshop-kind') as WorkshopElementKind;
                  if (!kind || !boardRef.current) return;
                  const rect = boardRef.current.getBoundingClientRect();
                  const xPct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                  const yPct = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
                  addWorkshopElement(kind, xPct, yPct);
                }}
                style={{
                  width: `${boardPxW}px`,
                  height: `${boardPxH}px`,
                  backgroundColor: bgColor,
                  border: borderWidthPx > 0 ? `${borderWidthPx}px solid ${borderColor}` : '1px dashed #CBD5E1',
                  borderRadius: `${borderRadiusPx}px`,
                  backgroundImage: showGrid
                    ? 'linear-gradient(rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.18) 1px, transparent 1px)'
                    : undefined,
                  backgroundSize: showGrid ? '20px 20px' : undefined,
                }}
                className="relative shadow-[var(--bs-shadow-lg)] overflow-hidden select-none"
              >
                {activeGuideX !== null && (
                  <div
                    style={{ left: `${activeGuideX}%` }}
                    className="absolute inset-y-0 w-px bg-indigo-500 pointer-events-none z-50"
                  />
                )}
                {activeGuideY !== null && (
                  <div
                    style={{ top: `${activeGuideY}%` }}
                    className="absolute inset-x-0 h-px bg-indigo-500 pointer-events-none z-50"
                  />
                )}

                {elements.length === 0 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs pointer-events-none px-4 text-center">
                    <span>Cliquez ou glissez des briques depuis la palette à gauche</span>
                  </div>
                )}

                {[...elements]
                  .filter((el) => el.visible !== false)
                  .sort((a, b) => a.zIndex - b.zIndex)
                  .map((item) => {
                    const isSel = item.id === selectedElId;
                    return (
                      <div
                        key={item.id}
                        onPointerDown={(e) => startDragMove(e, item)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElId(item.id);
                        }}
                        style={{
                          position: 'absolute',
                          left: `${item.xPct}%`,
                          top: `${item.yPct}%`,
                          width: `${item.wPct}%`,
                          height: `${item.hPct}%`,
                          transform: item.rotationDeg ? `rotate(${item.rotationDeg}deg)` : undefined,
                          opacity: item.opacity ?? 1,
                          zIndex: item.zIndex,
                        }}
                        className={`cursor-move box-border ${
                          isSel ? 'ring-2 ring-indigo-600 ring-offset-1' : 'hover:ring-1 hover:ring-indigo-400'
                        }`}
                      >
                        {renderWorkshopElementPreview(item)}
                        {isSel && !item.locked && (
                          <div
                            onPointerDown={(e) => startResize(e, item)}
                            title="Redimensionner"
                            className="w-3 h-3 rounded-full bg-indigo-600 border-2 border-white absolute -right-1.5 -bottom-1.5 cursor-nwse-resize"
                          />
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>

          {/* Panneau droit : Propriétés / Calques / Conteneur */}
          <div className="border-l border-[var(--bs-border)] bg-[var(--bs-surface)] flex flex-col min-h-0">
            <div className="p-2 border-b border-[var(--bs-border)] grid grid-cols-3 gap-1 shrink-0">
              {(
                [
                  ['props', 'Propriétés'],
                  ['layers', `Calques (${elements.length})`],
                  ['container', 'Conteneur'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRightPanelTab(id)}
                  className={`py-1 px-1.5 rounded-lg text-[11px] font-semibold truncate ${
                    rightPanelTab === id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[var(--bs-surface-alt)] text-[var(--bs-muted)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 text-xs">
              {rightPanelTab === 'props' && (
                <>
                  {!selectedElement ? (
                    <p className="text-[11px] text-[var(--bs-muted)]">
                      Sélectionnez un élément sur le canevas pour modifier ses propriétés ou en faire un champ personnalisable.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <input
                          type="text"
                          value={selectedElement.name}
                          onChange={(e) => updateEl(selectedElement.id, { name: e.target.value })}
                          className="flex-1 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => duplicateEl(selectedElement.id)}
                          title="Dupliquer"
                          className="p-1.5 rounded border border-[var(--bs-border)]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEl(selectedElement.id)}
                          title="Supprimer"
                          className="p-1.5 rounded border border-[var(--bs-border)] text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        {(
                          [
                            ['X (%)', 'xPct'],
                            ['Y (%)', 'yPct'],
                            ['Larg. (%)', 'wPct'],
                            ['Haut. (%)', 'hPct'],
                          ] as const
                        ).map(([lbl, key]) => (
                          <label key={key} className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                            <span>{lbl}</span>
                            <input
                              type="number"
                              value={Math.round(selectedElement[key])}
                              onChange={(e) => updateEl(selectedElement.id, { [key]: Number(e.target.value) || 0 })}
                              className="w-12 text-right bg-transparent outline-none font-semibold"
                            />
                          </label>
                        ))}
                      </div>

                      {(selectedElement.kind === 'image' || selectedElement.kind === 'illustration') && (
                        <label className="block space-y-1">
                          <span className="text-[11px] text-[var(--bs-muted)]">Importer une image</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                const src = String(reader.result || '');
                                updateEl(selectedElement.id, { imageSrc: src, text: src });
                              };
                              reader.readAsDataURL(file);
                            }}
                            className="w-full text-[11px]"
                          />
                        </label>
                      )}

                      {(selectedElement.kind === 'shape' || selectedElement.kind === 'color-zone') && (
                        <label className="block">
                          <span className="text-[11px] text-[var(--bs-muted)]">Forme</span>
                          <select
                            value={selectedElement.shapeKind ?? 'rounded-rect'}
                            onChange={(e) => updateEl(selectedElement.id, { shapeKind: e.target.value as ShapeKind })}
                            className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                          >
                            <option value="rectangle">Rectangle</option>
                            <option value="rounded-rect">Rectangle arrondi</option>
                            <option value="circle">Cercle</option>
                            <option value="ellipse">Ellipse</option>
                            <option value="ribbon">Ruban</option>
                            <option value="badge">Badge</option>
                            <option value="arrow-right">Flèche</option>
                            <option value="star">Étoile</option>
                          </select>
                        </label>
                      )}

                      {selectedElement.kind === 'icon' && (
                        <div className="space-y-1.5">
                          <input
                            type="search"
                            value={iconSearch}
                            onChange={(e) => setIconSearch(e.target.value)}
                            placeholder="Rechercher une icône…"
                            className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                          />
                          <div className="grid grid-cols-6 gap-1">
                            {iconChoices.map((ic) => {
                              const IC = getLucideIconComponent(ic.name);
                              return (
                                <button
                                  key={ic.name}
                                  type="button"
                                  onClick={() => updateEl(selectedElement.id, { iconName: ic.name })}
                                  className={`p-1 rounded border flex items-center justify-center ${
                                    selectedElement.iconName === ic.name ? 'border-indigo-600 bg-indigo-50' : 'border-[var(--bs-border)]'
                                  }`}
                                >
                                  <IC className="w-3.5 h-3.5" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {!['shape', 'color-zone', 'line', 'icon', 'image', 'illustration'].includes(selectedElement.kind) && (
                        <>
                          <label className="block">
                            <span className="text-[11px] text-[var(--bs-muted)]">Contenu / texte par défaut</span>
                            <textarea
                              rows={2}
                              value={selectedElement.text ?? ''}
                              onChange={(e) => updateEl(selectedElement.id, { text: e.target.value })}
                              className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                            />
                          </label>

                          <FontSelect
                            value={selectedElement.fontFamily || 'Open Sans'}
                            onChange={(f) => updateEl(selectedElement.id, { fontFamily: f })}
                            className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                          />

                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                              <span>Taille</span>
                              <input
                                type="number"
                                min={6}
                                max={36}
                                value={selectedElement.fontSizePt ?? 10}
                                onChange={(e) => updateEl(selectedElement.id, { fontSizePt: Number(e.target.value) || 10 })}
                                className="w-10 text-right bg-transparent outline-none"
                              />
                            </label>
                            <select
                              value={selectedElement.align ?? 'left'}
                              onChange={(e) => updateEl(selectedElement.id, { align: e.target.value as TextAlign })}
                              className="px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                            >
                              <option value="left">Gauche</option>
                              <option value="center">Centré</option>
                              <option value="right">Droite</option>
                              <option value="justify">Justifié</option>
                            </select>
                          </div>

                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                ['bold', 'Gras'],
                                ['italic', 'Italique'],
                                ['underline', 'Souligné'],
                              ] as const
                            ).map(([k, lbl]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => updateEl(selectedElement.id, { [k]: !selectedElement[k] })}
                                className={`py-1 rounded border text-[11px] font-semibold ${
                                  selectedElement[k] ? 'bg-indigo-600 text-white border-indigo-600' : 'border-[var(--bs-border)]'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <label className="flex flex-col items-center p-1 rounded border border-[var(--bs-border)]">
                          <span>Texte</span>
                          <input
                            type="color"
                            value={selectedElement.color || '#1E293B'}
                            onChange={(e) => updateEl(selectedElement.id, { color: e.target.value })}
                            className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="flex flex-col items-center p-1 rounded border border-[var(--bs-border)]">
                          <span>Fond</span>
                          <input
                            type="color"
                            value={selectedElement.bgColor && selectedElement.bgColor !== 'transparent' ? selectedElement.bgColor : '#EFF6FF'}
                            onChange={(e) => updateEl(selectedElement.id, { bgColor: e.target.value })}
                            className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="flex flex-col items-center p-1 rounded border border-[var(--bs-border)]">
                          <span>Bord</span>
                          <input
                            type="color"
                            value={selectedElement.borderColor || accentColor}
                            onChange={(e) => updateEl(selectedElement.id, { borderColor: e.target.value })}
                            className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                      </div>

                      {/* Configuration Champ dynamique (§9.5) */}
                      <div className="p-2.5 rounded-[7px] border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2">
                        <label className="flex items-center justify-between font-bold text-[11px] text-indigo-700 dark:text-indigo-300 cursor-pointer">
                          <span className="flex items-center gap-1">
                            <BadgeCheck className="w-3.5 h-3.5" /> Champ personnalisable
                          </span>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedElement.fieldConfig)}
                            onChange={(e) =>
                              updateEl(selectedElement.id, {
                                fieldConfig: e.target.checked
                                  ? {
                                      key: `champ_${selectedElement.id.slice(-4)}`,
                                      label: selectedElement.name || 'Champ libre',
                                      fieldType: selectedElement.kind === 'image' ? 'image' : 'text',
                                      required: false,
                                      repeatable: false,
                                    }
                                  : undefined,
                              })
                            }
                          />
                        </label>
                        {selectedElement.fieldConfig && (
                          <div className="space-y-1.5 text-[11px]">
                            <input
                              type="text"
                              placeholder="Libellé du champ"
                              value={selectedElement.fieldConfig.label}
                              onChange={(e) =>
                                updateEl(selectedElement.id, {
                                  fieldConfig: { ...selectedElement.fieldConfig!, label: e.target.value },
                                })
                              }
                              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                            />
                            <select
                              value={selectedElement.fieldConfig.fieldType}
                              onChange={(e) =>
                                updateEl(selectedElement.id, {
                                  fieldConfig: {
                                    ...selectedElement.fieldConfig!,
                                    fieldType: e.target.value as 'text' | 'textarea' | 'image' | 'reference',
                                  },
                                })
                              }
                              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                            >
                              <option value="text">Texte court</option>
                              <option value="textarea">Texte multi-lignes</option>
                              <option value="reference">Référence / Source</option>
                              <option value="image">Image</option>
                            </select>
                            <div className="flex gap-3">
                              <label className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={selectedElement.fieldConfig.required}
                                  onChange={(e) =>
                                    updateEl(selectedElement.id, {
                                      fieldConfig: { ...selectedElement.fieldConfig!, required: e.target.checked },
                                    })
                                  }
                                />
                                Obligatoire
                              </label>
                              <label className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={selectedElement.fieldConfig.repeatable}
                                  onChange={(e) =>
                                    updateEl(selectedElement.id, {
                                      fieldConfig: { ...selectedElement.fieldConfig!, repeatable: e.target.checked },
                                    })
                                  }
                                />
                                Répétable
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {rightPanelTab === 'layers' && (
                <div className="space-y-1.5">
                  <div className="font-bold text-[10.5px] uppercase text-[var(--bs-muted)] flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" /> Ordre des calques
                  </div>
                  {[...elements]
                    .sort((a, b) => b.zIndex - a.zIndex)
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedElId(item.id)}
                        className={`p-2 rounded-lg border flex items-center justify-between gap-1 cursor-pointer ${
                          item.id === selectedElId ? 'border-indigo-600 bg-indigo-50/40' : 'border-[var(--bs-border)]'
                        }`}
                      >
                        <span className="truncate font-medium flex-1">{item.name}</span>
                        <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => reorderElZ(item.id, 'up')} className="p-1">
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={() => reorderElZ(item.id, 'down')} className="p-1">
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateEl(item.id, { visible: item.visible === false })}
                            className="p-1"
                          >
                            {item.visible === false ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateEl(item.id, { locked: !item.locked })}
                            className="p-1"
                          >
                            {item.locked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {rightPanelTab === 'container' && (
                <div className="space-y-2.5">
                  <label className="block">
                    <span className="text-[11px] text-[var(--bs-muted)]">Description</span>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Largeur (mm)</span>
                      <input
                        type="number"
                        min={40}
                        max={200}
                        value={widthMm}
                        onChange={(e) => setWidthMm(Math.max(40, Math.min(200, Number(e.target.value) || 140)))}
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Hauteur (mm)</span>
                      <input
                        type="number"
                        min={20}
                        max={220}
                        value={heightMm}
                        onChange={(e) => setHeightMm(Math.max(20, Math.min(220, Number(e.target.value) || 58)))}
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <label className="flex flex-col items-center p-1 rounded border border-[var(--bs-border)]">
                      <span>Fond</span>
                      <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-6 h-5 border-0 bg-transparent cursor-pointer" />
                    </label>
                    <label className="flex flex-col items-center p-1 rounded border border-[var(--bs-border)]">
                      <span>Bordure</span>
                      <input type="color" value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-6 h-5 border-0 bg-transparent cursor-pointer" />
                    </label>
                    <label className="flex flex-col items-center p-1 rounded border border-[var(--bs-border)]">
                      <span>Accent</span>
                      <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="w-6 h-5 border-0 bg-transparent cursor-pointer" />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Épaisseur bord (px)</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={borderWidthPx}
                        onChange={(e) => setBorderWidthPx(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Rayon coins (px)</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={borderRadiusPx}
                        onChange={(e) => setBorderRadiusPx(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
