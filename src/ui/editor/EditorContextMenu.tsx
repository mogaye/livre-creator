import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Bookmark,
  BringToFront,
  Clipboard,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FilePlus,
  FilePlus2,
  FileText,
  Grid,
  Group,
  Image as ImageIcon,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  Move,
  Paintbrush,
  Palette,
  Ruler,
  Scissors,
  SendToBack,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  TextSelect,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { createId } from '../../core/model/defaults';
import { reorderChapters } from '../../core/editorial/editorialTools';
import { getSelectionCharRange, setSelectionCharRange } from '../../core/editorial/inlineRichText';
import {
  useBookStudio,
  type RightInspectorSection,
  type RightInspectorTab,
} from '../../state/useBookStudio';

export interface ContextMenuState {
  x: number;
  y: number;
  kind: 'element' | 'flow' | 'sheet' | 'ruler' | 'page-thumb' | 'chapter';
  pageIndex: number;
  elementId?: string;
  blockId?: string;
  chapterId?: string;
  rulerAxis?: 'x' | 'y';
  rulerMm?: number;
  guideIndex?: number;
  editableEl?: HTMLElement | null;
  selectionRange?: { start: number; end: number } | null;
  openerEl?: HTMLElement | null;
}

export function openGlobalContextMenu(menu: ContextMenuState) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<ContextMenuState>('bs:set-context-menu', { detail: menu }));
}

interface MenuEntry {
  id: string;
  label: string;
  shortcut?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

type MenuItemOrSeparator =
  | MenuEntry
  | { type: 'separator'; id: string }
  | { type: 'heading'; id: string; label: string };

async function readClipboardPlainText(): Promise<string | null> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      return await navigator.clipboard.readText();
    }
  } catch {
    // Fallback below if browser denies permission
  }
  return null;
}

function dispatchSyntheticPaste(target: HTMLElement, plainText: string): boolean {
  try {
    const evt = new Event('paste', { bubbles: true, cancelable: true }) as Event & {
      clipboardData?: { getData: (type: string) => string };
    };
    evt.clipboardData = {
      getData: (type: string) => (type === 'text/plain' ? plainText : ''),
    };
    target.dispatchEvent(evt);
    return true;
  } catch {
    return false;
  }
}

export const EditorContextMenu: React.FC<{
  menu: ContextMenuState | null;
  onClose: () => void;
}> = ({ menu, onClose }) => {
  const {
    doc,
    layout,
    preferences,
    selectedElementIds,
    editingElementId,
    setActivePageIndex,
    setEditingElementId,
    setSelectedBlockId,
    setSelectedElementIds,
    mutateDoc,
    updateCanvasElement,
    addCanvasElement,
    deleteSelectedElements,
    copySelectedElements,
    cutSelectedElements,
    pasteElements,
    canPaste,
    duplicateSelectedElements,
    groupSelectedElements,
    ungroupSelectedElements,
    alignSelectedElements,
    reorderElementZ,
    updateBlock,
    insertBlockAfter,
    moveFlowBlock,
    detachFlowBlockToCanvas,
    deleteBlock,
    setActiveModal,
    openInspectorSection,
    updatePreferences,
    showToast,
  } = useBookStudio();

  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [focusedIdx, setFocusedIdx] = useState(0);

  useLayoutEffect(() => {
    if (!menu) return;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const rect = menuRef.current?.getBoundingClientRect();
    const mw = rect?.width || 256;
    const mh = rect?.height || 380;
    const left = Math.max(8, Math.min(menu.x, vw - mw - 8));
    const top = Math.max(8, Math.min(menu.y, vh - mh - 8));
    setPos({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    setFocusedIdx(0);
    const raf =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => {
            const firstBtn = menuRef.current?.querySelector<HTMLButtonElement>('button[role="menuitem"]:not([disabled])');
            firstBtn?.focus();
          })
        : null;

    const onPointerDownOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onScrollOrResize = () => onClose();

    window.addEventListener('pointerdown', onPointerDownOutside, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      if (raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', onPointerDownOutside, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [menu, onClose]);

  if (!menu || typeof document === 'undefined') return null;

  const restoreTextSelection = () => {
    const editable = menu.editableEl;
    if (!editable || !editable.isConnected) return null;
    editable.focus();
    if (menu.selectionRange) {
      setSelectionCharRange(editable, menu.selectionRange.start, menu.selectionRange.end);
    }
    return editable;
  };

  const handleTextCutCopy = (isCut: boolean) => {
    const editable = restoreTextSelection();
    if (!editable) return;
    const selectedText = window.getSelection()?.toString() ?? '';
    if (selectedText && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(selectedText).catch(() => undefined);
    }
    if (typeof document.execCommand === 'function') {
      document.execCommand(isCut ? 'cut' : 'copy');
    }
    onClose();
  };

  const handleTextPaste = async () => {
    onClose();
    const target =
      restoreTextSelection() ||
      (document.getElementById(`bs-page-${menu.pageIndex}`)?.querySelector('.bs-page-sheet') as HTMLElement | null);
    if (!target) return;

    const text = await readClipboardPlainText();
    if (text !== null) {
      dispatchSyntheticPaste(target, text);
      return;
    }
    if (typeof document.execCommand === 'function' && document.execCommand('paste')) {
      return;
    }
    showToast('Utilisez Ctrl+V pour coller depuis le presse-papiers système');
  };

  const handleSelectAllInEditable = () => {
    const editable = restoreTextSelection();
    if (!editable) {
      onClose();
      return;
    }
    const len = (editable.textContent ?? '').length;
    setSelectionCharRange(editable, 0, len);
    onClose();
  };

  const togglePageMetaFlag = (pageIdx: number, key: 'isHidden' | 'isBookmarked' | 'isFavorite' | 'hideHeader' | 'hideFooter') => {
    const secId = layout.pages[pageIdx]?.sectionId ?? doc.sections[0].id;
    mutateDoc((prev) => {
      const metas = [...prev.pageMetas];
      while (metas.length <= pageIdx) {
        metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
      }
      metas[pageIdx] = { ...metas[pageIdx], [key]: !metas[pageIdx][key] };
      return { ...prev, pageMetas: metas };
    }, 'Mettre à jour la page');
  };

  const addStandalonePage = () => {
    const nextIdx = layout.pages.length;
    const secId = layout.pages[menu.pageIndex]?.sectionId ?? doc.sections[0].id;
    mutateDoc((prev) => {
      const metas = [...prev.pageMetas];
      while (metas.length <= nextIdx) {
        metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
      }
      metas[nextIdx] = { ...metas[nextIdx], isStandalone: true, label: `Page ${nextIdx + 1}` };
      return { ...prev, pageMetas: metas };
    }, 'Ajouter une page');
    setActivePageIndex(nextIdx);
    showToast(`Page ${nextIdx + 1} ajoutée`);
  };

  const duplicatePage = (pageIdx: number) => {
    const targetIdx = layout.pages.length;
    const secId = layout.pages[pageIdx]?.sectionId ?? doc.sections[0].id;
    mutateDoc((prev) => {
      const elems = prev.elements
        .filter((e) => e.pageIndex === pageIdx)
        .map((e) => ({
          ...structuredClone(e),
          id: createId('el'),
          pageIndex: targetIdx,
          pageId: `page-${targetIdx + 1}`,
        }));
      const metas = [...prev.pageMetas];
      while (metas.length <= targetIdx) {
        metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
      }
      return {
        ...prev,
        pageMetas: metas,
        elements: [...prev.elements, ...elems],
      };
    }, `Dupliquer page ${pageIdx + 1}`);
    showToast(`Page ${pageIdx + 1} dupliquée`);
  };

  const deletePageAt = (pageIdx: number) => {
    if (layout.pages.length <= 1) return;
    mutateDoc((prev) => {
      const remainingElems = prev.elements
        .filter((e) => e.pageIndex !== pageIdx)
        .map((e) => (e.pageIndex > pageIdx ? { ...e, pageIndex: e.pageIndex - 1 } : e));
      const sliceBlockIds = new Set(layout.pages[pageIdx]?.flowSlices.map((s) => s.block.id) ?? []);
      const nextFlow =
        sliceBlockIds.size > 0 && prev.flow.length > sliceBlockIds.size
          ? prev.flow.filter((b) => !sliceBlockIds.has(b.id))
          : prev.flow;
      const nextMetas = prev.pageMetas.filter((_, idx) => idx !== pageIdx);
      return {
        ...prev,
        flow: nextFlow,
        elements: remainingElems,
        pageMetas: nextMetas,
      };
    }, `Supprimer page ${pageIdx + 1}`);
    const nextLen = Math.max(1, layout.pages.length - 1);
    if (menu.pageIndex >= nextLen) {
      setActivePageIndex(nextLen - 1);
    }
  };

  const openElementSection = (elId: string, tab: RightInspectorTab, section: RightInspectorSection) => {
    setActivePageIndex(menu.pageIndex);
    setSelectedElementIds([elId]);
    setSelectedBlockId(null);
    openInspectorSection(tab, section);
    onClose();
  };

  const openFlowSection = (blockId: string, tab: RightInspectorTab, section: RightInspectorSection) => {
    setActivePageIndex(menu.pageIndex);
    setSelectedBlockId(blockId);
    setSelectedElementIds([]);
    setEditingElementId(null);
    openInspectorSection(tab, section);
    onClose();
  };

  const openPageSection = (tab: RightInspectorTab, section: RightInspectorSection) => {
    setActivePageIndex(menu.pageIndex);
    setSelectedElementIds([]);
    setSelectedBlockId(null);
    setEditingElementId(null);
    openInspectorSection(tab, section);
    onClose();
  };

  const items: MenuItemOrSeparator[] = [];

  if (menu.kind === 'element' && menu.elementId) {
    const el = doc.elements.find((item) => item.id === menu.elementId);
    if (!el) return null;
    const isEditingThis = editingElementId === el.id;
    const isTextEditable =
      el.type === 'text' ||
      el.type === 'shape' ||
      el.type === 'callout' ||
      el.type === 'custom-component' ||
      el.type === 'table' ||
      el.type === 'chart' ||
      el.type === 'equation';
    const hasEditableField = Boolean(menu.editableEl && menu.editableEl.isConnected);
    const hasBorder = !(
      el.strokeColor === 'transparent' ||
      el.strokeWidthPt === 0 ||
      (el.type === 'callout' && !el.strokeColor && el.strokeWidthPt === undefined)
    );
    const isTransp = el.fillColor === 'transparent';

    if (hasEditableField || isEditingThis) {
      items.push(
        {
          id: 'txt-cut',
          label: 'Couper le texte',
          shortcut: 'Ctrl+X',
          icon: <Scissors className="w-3.5 h-3.5" />,
          disabled: !hasEditableField,
          onSelect: () => handleTextCutCopy(true),
        },
        {
          id: 'txt-copy',
          label: 'Copier le texte',
          shortcut: 'Ctrl+C',
          icon: <Copy className="w-3.5 h-3.5" />,
          disabled: !hasEditableField,
          onSelect: () => handleTextCutCopy(false),
        },
        {
          id: 'txt-paste',
          label: 'Coller le texte',
          shortcut: 'Ctrl+V',
          icon: <Clipboard className="w-3.5 h-3.5" />,
          onSelect: () => {
            void handleTextPaste();
          },
        },
        {
          id: 'txt-select-all',
          label: 'Tout sélectionner (zone)',
          shortcut: 'Ctrl+A',
          icon: <TextSelect className="w-3.5 h-3.5" />,
          disabled: !hasEditableField,
          onSelect: handleSelectAllInEditable,
        },
        { type: 'separator', id: 'sep-text' }
      );
    }

    if (isTextEditable) {
      items.push({
        id: 'el-edit',
        label: isEditingThis ? 'Quitter l’édition (déplacer)' : 'Modifier le texte',
        shortcut: isEditingThis ? 'Échap' : 'F2',
        icon: isEditingThis ? <Move className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />,
        onSelect: () => {
          if (isEditingThis) {
            setEditingElementId(null);
          } else if (
            el.type === 'text' ||
            el.type === 'shape' ||
            el.type === 'callout' ||
            el.type === 'custom-component'
          ) {
            setSelectedElementIds([el.id]);
            setEditingElementId(el.id);
          } else if (el.type === 'table') setActiveModal('table-edit');
          else if (el.type === 'chart') setActiveModal('chart-edit');
          else if (el.type === 'equation') setActiveModal('equation');
          onClose();
        },
      });
    }

    items.push(
      {
        id: 'el-lock',
        label: el.locked ? 'Déverrouiller la position' : 'Verrouiller la position',
        shortcut: 'Ctrl+L',
        icon: el.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />,
        onSelect: () => {
          updateCanvasElement(
            el.id,
            { locked: !el.locked },
            el.locked ? 'Déverrouiller la position' : 'Verrouiller la position'
          );
          showToast(el.locked ? 'Position déverrouillée' : 'Position verrouillée (texte modifiable)');
          onClose();
        },
      },
      { type: 'separator', id: 'sep-edit' },
      {
        id: 'el-dup',
        label: 'Dupliquer',
        shortcut: 'Ctrl+D',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => {
          duplicateSelectedElements();
          onClose();
        },
      },
      {
        id: 'el-copy',
        label: 'Copier l’objet',
        shortcut: 'Ctrl+C',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => {
          copySelectedElements();
          onClose();
        },
      },
      {
        id: 'el-cut',
        label: 'Couper l’objet',
        shortcut: 'Ctrl+X',
        icon: <Scissors className="w-3.5 h-3.5" />,
        disabled: Boolean(el.locked),
        onSelect: () => {
          cutSelectedElements();
          onClose();
        },
      }
    );

    if (canPaste) {
      items.push({
        id: 'el-paste',
        label: 'Coller l’objet',
        shortcut: 'Ctrl+V',
        icon: <Clipboard className="w-3.5 h-3.5" />,
        onSelect: () => {
          pasteElements();
          onClose();
        },
      });
    }

    items.push({ type: 'separator', id: 'sep-style' });

    if (el.type === 'callout' || el.type === 'text' || el.type === 'shape' || el.type === 'equation') {
      items.push(
        {
          id: 'el-font-inc',
          label: 'Agrandir le texte (A+)',
          icon: <Type className="w-3.5 h-3.5" />,
          onSelect: () => {
            if (el.type === 'callout' && el.calloutData) {
              updateCanvasElement(
                el.id,
                { calloutData: { ...el.calloutData, fontSizePt: Math.min(28, (el.calloutData.fontSizePt ?? 10) + 1) } },
                'Taille texte +'
              );
            } else if (el.type === 'text' && el.textData) {
              const cur = el.textData.runs[0]?.fontSizePt ?? 11;
              updateCanvasElement(
                el.id,
                { textData: { ...el.textData, runs: el.textData.runs.map((r) => ({ ...r, fontSizePt: Math.min(48, cur + 1) })) } },
                'Taille texte +'
              );
            } else if (el.type === 'shape' && el.shapeData) {
              const runs = el.shapeData.labelRuns?.length ? el.shapeData.labelRuns : [{ text: '' }];
              const cur = runs[0]?.fontSizePt ?? 11;
              updateCanvasElement(
                el.id,
                { shapeData: { ...el.shapeData, labelRuns: runs.map((r) => ({ ...r, fontSizePt: Math.min(48, cur + 1) })) } },
                'Taille texte +'
              );
            } else if (el.type === 'equation' && el.equationData) {
              updateCanvasElement(
                el.id,
                { equationData: { ...el.equationData, fontSizePt: Math.min(28, el.equationData.fontSizePt + 1) } },
                'Taille équation +'
              );
            }
            onClose();
          },
        },
        {
          id: 'el-font-dec',
          label: 'Réduire le texte (A-)',
          icon: <Type className="w-3.5 h-3.5" />,
          onSelect: () => {
            if (el.type === 'callout' && el.calloutData) {
              updateCanvasElement(
                el.id,
                { calloutData: { ...el.calloutData, fontSizePt: Math.max(7, (el.calloutData.fontSizePt ?? 10) - 1) } },
                'Taille texte -'
              );
            } else if (el.type === 'text' && el.textData) {
              const cur = el.textData.runs[0]?.fontSizePt ?? 11;
              updateCanvasElement(
                el.id,
                { textData: { ...el.textData, runs: el.textData.runs.map((r) => ({ ...r, fontSizePt: Math.max(7, cur - 1) })) } },
                'Taille texte -'
              );
            } else if (el.type === 'shape' && el.shapeData) {
              const runs = el.shapeData.labelRuns?.length ? el.shapeData.labelRuns : [{ text: '' }];
              const cur = runs[0]?.fontSizePt ?? 11;
              updateCanvasElement(
                el.id,
                { shapeData: { ...el.shapeData, labelRuns: runs.map((r) => ({ ...r, fontSizePt: Math.max(7, cur - 1) })) } },
                'Taille texte -'
              );
            } else if (el.type === 'equation' && el.equationData) {
              updateCanvasElement(
                el.id,
                { equationData: { ...el.equationData, fontSizePt: Math.max(8, el.equationData.fontSizePt - 1) } },
                'Taille équation -'
              );
            }
            onClose();
          },
        }
      );
    }

    items.push(
      {
        id: 'el-border',
        label: hasBorder ? 'Sans contour (retirer)' : '+Contour (ajouter)',
        icon: <Square className="w-3.5 h-3.5" />,
        onSelect: () => {
          const nextColor =
            el.type === 'shape'
              ? '#2563EB'
              : el.type === 'callout'
              ? el.calloutData?.color || '#2563EB'
              : '#CBD5E1';
          updateCanvasElement(
            el.id,
            hasBorder
              ? { strokeColor: 'transparent', strokeWidthPt: 0 }
              : { strokeColor: nextColor, strokeWidthPt: el.type === 'callout' ? 1.5 : 1 },
            hasBorder ? 'Retirer contour' : 'Remettre contour'
          );
          onClose();
        },
      },
      {
        id: 'el-fill',
        label: isTransp ? 'Fond opaque (remplir)' : 'Fond transparent (Transp.)',
        icon: <Palette className="w-3.5 h-3.5" />,
        onSelect: () => {
          updateCanvasElement(
            el.id,
            { fillColor: isTransp ? (el.type === 'shape' ? '#DBEAFE' : '#FFFFFF') : 'transparent' },
            isTransp ? 'Fond rempli' : 'Fond transparent'
          );
          onClose();
        },
      },
      { type: 'separator', id: 'sep-arrange' },
      {
        id: 'el-z-front',
        label: 'Mettre au premier plan',
        shortcut: 'Ctrl+Maj+]',
        icon: <BringToFront className="w-3.5 h-3.5" />,
        onSelect: () => {
          reorderElementZ(el.id, 'front');
          onClose();
        },
      },
      {
        id: 'el-z-forward',
        label: 'Avancer d’un plan',
        shortcut: 'Ctrl+]',
        icon: <ArrowUp className="w-3.5 h-3.5" />,
        onSelect: () => {
          reorderElementZ(el.id, 'forward');
          onClose();
        },
      },
      {
        id: 'el-z-backward',
        label: 'Reculer d’un plan',
        shortcut: 'Ctrl+[',
        icon: <ArrowDown className="w-3.5 h-3.5" />,
        onSelect: () => {
          reorderElementZ(el.id, 'backward');
          onClose();
        },
      },
      {
        id: 'el-z-back',
        label: 'Mettre à l’arrière-plan',
        shortcut: 'Ctrl+Maj+[',
        icon: <SendToBack className="w-3.5 h-3.5" />,
        onSelect: () => {
          reorderElementZ(el.id, 'back');
          onClose();
        },
      },
      {
        id: 'el-center-h',
        label: 'Centrer horizontalement',
        icon: <AlignCenterHorizontal className="w-3.5 h-3.5" />,
        disabled: Boolean(el.locked),
        onSelect: () => {
          alignSelectedElements('center');
          onClose();
        },
      },
      {
        id: 'el-center-v',
        label: 'Centrer verticalement',
        icon: <AlignCenterVertical className="w-3.5 h-3.5" />,
        disabled: Boolean(el.locked),
        onSelect: () => {
          alignSelectedElements('middle');
          onClose();
        },
      },
      {
        id: 'el-visibility',
        label: el.visible ? 'Masquer ce calque' : 'Afficher ce calque',
        icon: el.visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />,
        onSelect: () => {
          updateCanvasElement(el.id, { visible: !el.visible }, el.visible ? 'Masquer calque' : 'Afficher calque');
          onClose();
        },
      }
    );

    if (selectedElementIds.length > 1) {
      items.push({
        id: 'el-group',
        label: 'Grouper la sélection',
        shortcut: 'Ctrl+G',
        icon: <Group className="w-3.5 h-3.5" />,
        onSelect: () => {
          groupSelectedElements();
          onClose();
        },
      });
    } else if (el.groupId) {
      items.push({
        id: 'el-ungroup',
        label: 'Dissocier le groupe',
        shortcut: 'Ctrl+Maj+G',
        icon: <Ungroup className="w-3.5 h-3.5" />,
        onSelect: () => {
          ungroupSelectedElements();
          onClose();
        },
      });
    }

    const elKindLabelMap: Record<string, string> = {
      callout: 'Encadré',
      'custom-component': 'Composant',
      image: 'Image',
      icon: 'Icône',
      shape: 'Forme',
      text: 'Zone de texte',
      chart: 'Graphique',
      table: 'Tableau',
      equation: 'Équation',
      barcode: 'Code-barres',
      drawing: 'Tracé',
    };
    const elContentLabelMap: Record<string, string> = {
      callout: 'Réglages de l’encadré',
      'custom-component': 'Réglages du composant',
      image: 'Réglages de l’image (cadre, filtres)',
      icon: 'Couleurs & style de l’icône',
      shape: 'Forme, texte & symétrie',
      text: 'Contenu & mise en page texte',
      chart: 'Données du graphique',
      table: 'Réglages du tableau',
      equation: 'Formule & couleur (KaTeX)',
      barcode: 'Code-barres ISBN & prix',
      drawing: 'Couleur & épaisseur du tracé',
    };
    const hasElementTypography =
      el.type === 'callout' ||
      el.type === 'text' ||
      el.type === 'shape' ||
      el.type === 'custom-component' ||
      el.type === 'table' ||
      el.type === 'chart';

    items.push(
      { type: 'separator', id: 'sep-el-inspector' },
      { type: 'heading', id: 'hd-el-inspector', label: `Réglages sur le côté · ${elKindLabelMap[el.type] ?? 'Élément'}` },
      {
        id: 'el-sec-content',
        label: elContentLabelMap[el.type] ?? 'Réglages spécifiques',
        icon: el.type === 'image' ? <ImageIcon className="w-3.5 h-3.5" /> : el.type === 'icon' ? <Sparkles className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />,
        onSelect: () => openElementSection(el.id, 'properties', 'content'),
      },
      {
        id: 'el-sec-appearance',
        label: el.type === 'icon' ? 'Fond & bordure du cadre' : 'Couleurs, fond & contour',
        icon: <Palette className="w-3.5 h-3.5" />,
        onSelect: () => openElementSection(el.id, 'properties', 'appearance'),
      }
    );

    if (hasElementTypography) {
      items.push({
        id: 'el-sec-typo',
        label: 'Police & Typographie',
        icon: <Type className="w-3.5 h-3.5" />,
        onSelect: () => openElementSection(el.id, 'typography', 'typography'),
      });
    }

    items.push(
      {
        id: 'el-sec-geometry',
        label: 'Dimensions, position & opacité',
        icon: <Maximize2 className="w-3.5 h-3.5" />,
        onSelect: () => openElementSection(el.id, 'properties', 'geometry'),
      },
      {
        id: 'el-sec-alignment',
        label: 'Alignement & plan',
        icon: <AlignCenterHorizontal className="w-3.5 h-3.5" />,
        onSelect: () => openElementSection(el.id, 'properties', 'alignment'),
      },
      {
        id: 'el-sec-layers',
        label: 'Calques de la page',
        icon: <Layers className="w-3.5 h-3.5" />,
        onSelect: () => openElementSection(el.id, 'layers', 'layers'),
      },
      { type: 'separator', id: 'sep-del' },
      {
        id: 'el-delete',
        label: el.locked ? 'Élément verrouillé (déverrouiller d’abord)' : 'Supprimer',
        shortcut: 'Suppr',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        disabled: Boolean(el.locked),
        onSelect: () => {
          deleteSelectedElements();
          onClose();
        },
      }
    );
  } else if (menu.kind === 'ruler') {
    const axisLabel = menu.rulerAxis === 'x' ? 'vertical' : 'horizontal';
    const guides = preferences.guides ?? { xMm: [], yMm: [] };
    const hasGuides = guides.xMm.length > 0 || guides.yMm.length > 0;

    if (menu.rulerAxis && menu.guideIndex !== undefined) {
      items.push({
        id: 'ruler-del-guide',
        label: 'Supprimer ce repère',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        onSelect: () => {
          updatePreferences({
            guides:
              menu.rulerAxis === 'x'
                ? { ...guides, xMm: guides.xMm.filter((_, i) => i !== menu.guideIndex) }
                : { ...guides, yMm: guides.yMm.filter((_, i) => i !== menu.guideIndex) },
          });
          onClose();
        },
      });
    }

    if (menu.rulerAxis && menu.rulerMm !== undefined) {
      items.push({
        id: 'ruler-add-guide',
        label: `Ajouter un repère ${axisLabel} à ${menu.rulerMm} mm`,
        icon: <Ruler className="w-3.5 h-3.5" />,
        onSelect: () => {
          const val = menu.rulerMm!;
          if (menu.rulerAxis === 'x') {
            if (!guides.xMm.some((v) => Math.abs(v - val) < 0.5)) {
              updatePreferences({ guides: { ...guides, xMm: [...guides.xMm, val] } });
            }
          } else {
            if (!guides.yMm.some((v) => Math.abs(v - val) < 0.5)) {
              updatePreferences({ guides: { ...guides, yMm: [...guides.yMm, val] } });
            }
          }
          onClose();
        },
      });
    }

    if (hasGuides) {
      items.push({
        id: 'ruler-clear-guides',
        label: 'Effacer tous les repères',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        onSelect: () => {
          updatePreferences({ guides: { xMm: [], yMm: [] } });
          showToast('Tous les repères supprimés');
          onClose();
        },
      });
    }

    items.push(
      { type: 'separator', id: 'sep-ruler-units' },
      ...(['mm', 'cm', 'pt'] as const).map((unit) => ({
        id: `ruler-unit-${unit}`,
        label: `Unité : ${unit}${preferences.unit === unit ? ' ✓' : ''}`,
        icon: <Ruler className="w-3.5 h-3.5" />,
        onSelect: () => {
          updatePreferences({ unit });
          onClose();
        },
      })),
      { type: 'separator', id: 'sep-ruler-snap' },
      {
        id: 'ruler-snap-guides',
        label: preferences.snapToGuides ? 'Désactiver l’aimantation aux repères' : 'Activer l’aimantation aux repères',
        icon: <Magnet className="w-3.5 h-3.5" />,
        onSelect: () => {
          updatePreferences({ snapToGuides: !preferences.snapToGuides });
          onClose();
        },
      },
      {
        id: 'ruler-show-grid',
        label: preferences.showGrid ? 'Masquer la grille' : 'Afficher la grille',
        icon: <Grid className="w-3.5 h-3.5" />,
        onSelect: () => {
          updatePreferences({ showGrid: !preferences.showGrid });
          onClose();
        },
      }
    );
  } else if (menu.kind === 'page-thumb') {
    const pageMeta = layout.pages[menu.pageIndex]?.meta;
    const isHidden = Boolean(pageMeta?.isHidden);
    const isBookmarked = Boolean(pageMeta?.isBookmarked);
    const isFavorite = Boolean(pageMeta?.isFavorite);
    const hideHeader = Boolean(pageMeta?.hideHeader);
    const hideFooter = Boolean(pageMeta?.hideFooter);

    items.push(
      {
        id: 'pg-goto',
        label: `Aller à la page ${menu.pageIndex + 1}`,
        icon: <Eye className="w-3.5 h-3.5" />,
        onSelect: () => {
          setActivePageIndex(menu.pageIndex);
          document.getElementById(`bs-page-${menu.pageIndex}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          onClose();
        },
      },
      {
        id: 'pg-add',
        label: 'Ajouter une nouvelle page',
        icon: <FilePlus className="w-3.5 h-3.5" />,
        onSelect: () => {
          addStandalonePage();
          onClose();
        },
      },
      {
        id: 'pg-dup',
        label: 'Dupliquer cette page',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => {
          duplicatePage(menu.pageIndex);
          onClose();
        },
      },
      { type: 'separator', id: 'sep-pg-flags' },
      {
        id: 'pg-bookmark',
        label: isBookmarked ? 'Retirer le signet' : 'Ajouter un signet',
        icon: <Bookmark className="w-3.5 h-3.5" />,
        onSelect: () => {
          togglePageMetaFlag(menu.pageIndex, 'isBookmarked');
          onClose();
        },
      },
      {
        id: 'pg-favorite',
        label: isFavorite ? 'Retirer des favoris' : 'Marquer comme favori',
        icon: <Star className="w-3.5 h-3.5" />,
        onSelect: () => {
          togglePageMetaFlag(menu.pageIndex, 'isFavorite');
          onClose();
        },
      },
      {
        id: 'pg-hide',
        label: isHidden ? 'Afficher cette page' : 'Masquer temporairement',
        icon: isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />,
        onSelect: () => {
          togglePageMetaFlag(menu.pageIndex, 'isHidden');
          onClose();
        },
      },
      {
        id: 'pg-header',
        label: hideHeader ? 'Afficher l’en-tête' : 'Masquer l’en-tête',
        icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
        onSelect: () => {
          togglePageMetaFlag(menu.pageIndex, 'hideHeader');
          onClose();
        },
      },
      {
        id: 'pg-footer',
        label: hideFooter ? 'Afficher le pied de page' : 'Masquer le pied de page',
        icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
        onSelect: () => {
          togglePageMetaFlag(menu.pageIndex, 'hideFooter');
          onClose();
        },
      },
      { type: 'separator', id: 'sep-pg-inspector' },
      { type: 'heading', id: 'hd-pg-inspector', label: `Réglages sur le côté · Page ${menu.pageIndex + 1}` },
      {
        id: 'pg-sec-format',
        label: 'Format & orientation de page',
        icon: <FileText className="w-3.5 h-3.5" />,
        onSelect: () => openPageSection('properties', 'page-format'),
      },
      {
        id: 'pg-sec-margins',
        label: 'Marges & repères',
        icon: <Ruler className="w-3.5 h-3.5" />,
        onSelect: () => openPageSection('properties', 'page-margins'),
      },
      {
        id: 'pg-sec-bg',
        label: 'Couleur, en-tête & pied de page',
        icon: <Palette className="w-3.5 h-3.5" />,
        onSelect: () => openPageSection('properties', 'page-background'),
      },
      {
        id: 'pg-sec-layers',
        label: 'Calques de la page',
        icon: <Layers className="w-3.5 h-3.5" />,
        onSelect: () => openPageSection('layers', 'layers'),
      },
      { type: 'separator', id: 'sep-pg-del' },
      {
        id: 'pg-delete',
        label: 'Supprimer cette page',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        disabled: layout.pages.length <= 1,
        onSelect: () => {
          deletePageAt(menu.pageIndex);
          onClose();
        },
      }
    );
  } else if (menu.kind === 'chapter' && menu.chapterId) {
    const chIdx = doc.chapters.findIndex((c) => c.id === menu.chapterId);
    const ch = chIdx >= 0 ? doc.chapters[chIdx] : null;
    if (!ch) return null;
    const pIdx =
      (ch.startBlockId ? layout.blockPageMap[ch.startBlockId] : undefined) ??
      layout.chapterPageMap[ch.id] ??
      0;

    items.push(
      {
        id: 'ch-goto',
        label: `Aller au chapitre (p. ${pIdx + 1})`,
        icon: <Eye className="w-3.5 h-3.5" />,
        onSelect: () => {
          setActivePageIndex(pIdx);
          if (ch.startBlockId) setSelectedBlockId(ch.startBlockId);
          document.getElementById(`bs-page-${pIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          onClose();
        },
      },
      {
        id: 'ch-up',
        label: 'Monter le chapitre',
        icon: <ArrowUp className="w-3.5 h-3.5" />,
        disabled: chIdx === 0,
        onSelect: () => {
          mutateDoc((prev) => reorderChapters(prev, chIdx, chIdx - 1), 'Monter chapitre');
          onClose();
        },
      },
      {
        id: 'ch-down',
        label: 'Descendre le chapitre',
        icon: <ArrowDown className="w-3.5 h-3.5" />,
        disabled: chIdx === doc.chapters.length - 1,
        onSelect: () => {
          mutateDoc((prev) => reorderChapters(prev, chIdx, chIdx + 1), 'Descendre chapitre');
          onClose();
        },
      },
      { type: 'separator', id: 'sep-ch-del' },
      {
        id: 'ch-del',
        label: 'Supprimer ce chapitre',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        onSelect: () => {
          mutateDoc((prev) => {
            const filtered = prev.chapters
              .filter((c) => c.id !== ch.id)
              .map((c, i) => ({ ...c, number: String(i + 1) }));
            const nextFlow = prev.flow.map((b) =>
              b.chapterId === ch.id ? { ...b, chapterId: undefined } : b
            );
            return { ...prev, chapters: filtered, flow: nextFlow };
          }, `Supprimer chapitre ${ch.title}`);
          showToast(`Chapitre « ${ch.title} » supprimé`);
          onClose();
        },
      }
    );
  } else {
    const hasEditableField = Boolean(menu.editableEl && menu.editableEl.isConnected);
    const curPage = layout.pages[menu.pageIndex];
    const secId = curPage?.sectionId ?? doc.sections[0]?.id ?? 'sec-1';
    const flowBlock = menu.blockId ? doc.flow.find((b) => b.id === menu.blockId) : undefined;
    const isBreakBlock =
      flowBlock?.type === 'page-break' ||
      flowBlock?.type === 'column-break' ||
      flowBlock?.type === 'section-break';

    if (hasEditableField) {
      items.push(
        {
          id: 'flow-cut',
          label: 'Couper le texte',
          shortcut: 'Ctrl+X',
          icon: <Scissors className="w-3.5 h-3.5" />,
          onSelect: () => handleTextCutCopy(true),
        },
        {
          id: 'flow-copy',
          label: 'Copier le texte',
          shortcut: 'Ctrl+C',
          icon: <Copy className="w-3.5 h-3.5" />,
          onSelect: () => handleTextCutCopy(false),
        }
      );
    }

    if (!isBreakBlock) {
      items.push({
        id: 'flow-paste',
        label: menu.kind === 'sheet' ? 'Coller sur la page' : 'Coller ici',
        shortcut: 'Ctrl+V',
        icon: <Clipboard className="w-3.5 h-3.5" />,
        onSelect: () => {
          void handleTextPaste();
        },
      });
    }

    if (hasEditableField) {
      items.push({
        id: 'flow-select-all',
        label: 'Tout sélectionner',
        shortcut: 'Ctrl+A',
        icon: <TextSelect className="w-3.5 h-3.5" />,
        onSelect: handleSelectAllInEditable,
      });
    }

    if (canPaste) {
      items.push({
        id: 'sheet-paste-el',
        label: 'Coller l’objet copié',
        icon: <Clipboard className="w-3.5 h-3.5" />,
        onSelect: () => {
          pasteElements();
          onClose();
        },
      });
    }

    if (flowBlock?.type === 'table') {
      items.push(
        { type: 'separator', id: 'sep-flow-special' },
        {
          id: 'flow-edit-table',
          label: 'Modifier le tableau…',
          icon: <Edit3 className="w-3.5 h-3.5" />,
          onSelect: () => {
            setSelectedBlockId(flowBlock.id);
            setActiveModal('table-edit');
            onClose();
          },
        }
      );
    } else if (flowBlock?.type === 'equation') {
      items.push(
        { type: 'separator', id: 'sep-flow-special' },
        {
          id: 'flow-edit-eq',
          label: 'Modifier l’équation…',
          icon: <Edit3 className="w-3.5 h-3.5" />,
          onSelect: () => {
            setSelectedBlockId(flowBlock.id);
            setActiveModal('equation');
            onClose();
          },
        }
      );
    } else if (flowBlock?.type === 'bibliography' || flowBlock?.type === 'glossary') {
      items.push(
        { type: 'separator', id: 'sep-flow-special' },
        {
          id: 'flow-edit-refs',
          label: 'Gérer les références…',
          icon: <Edit3 className="w-3.5 h-3.5" />,
          onSelect: () => {
            setSelectedBlockId(flowBlock.id);
            setActiveModal('notes-biblio');
            onClose();
          },
        }
      );
    } else if (flowBlock?.type === 'callout' && flowBlock.callout) {
      const c = flowBlock.callout;
      const borderless = c.borderless !== false;
      items.push(
        { type: 'separator', id: 'sep-flow-callout' },
        {
          id: 'flow-callout-inc',
          label: 'Agrandir le texte (A+)',
          icon: <Type className="w-3.5 h-3.5" />,
          onSelect: () => {
            updateBlock(
              flowBlock.id,
              { callout: { ...c, fontSizePt: Math.min(28, (c.fontSizePt ?? 10) + 1) } },
              'Taille texte +'
            );
            onClose();
          },
        },
        {
          id: 'flow-callout-dec',
          label: 'Réduire le texte (A-)',
          icon: <Type className="w-3.5 h-3.5" />,
          onSelect: () => {
            updateBlock(
              flowBlock.id,
              { callout: { ...c, fontSizePt: Math.max(7, (c.fontSizePt ?? 10) - 1) } },
              'Taille texte -'
            );
            onClose();
          },
        },
        {
          id: 'flow-callout-border',
          label: borderless ? '+Contour (ajouter)' : 'Sans contour (retirer)',
          icon: <Square className="w-3.5 h-3.5" />,
          onSelect: () => {
            updateBlock(flowBlock.id, { callout: { ...c, borderless: !borderless } }, 'Contour encadré');
            onClose();
          },
        }
      );
    }

    items.push({ type: 'separator', id: 'sep-flow-struct' });

    if (!isBreakBlock) {
      items.push({
        id: 'flow-new-para',
        label: menu.kind === 'flow' ? 'Nouveau paragraphe après' : 'Nouveau paragraphe',
        icon: <FilePlus2 className="w-3.5 h-3.5" />,
        onSelect: () => {
          const newId = createId('blk');
          insertBlockAfter(
            menu.blockId ?? null,
            {
              id: newId,
              sectionId: secId,
              type: 'paragraph',
              styleId: 'body',
              runs: [{ text: '' }],
            },
            'Nouveau paragraphe'
          );
          setSelectedBlockId(newId);
          setSelectedElementIds([]);
          onClose();
        },
      });
    }

    if (menu.kind === 'sheet') {
      items.push({
        id: 'sheet-add-textbox',
        label: 'Ajouter une zone de texte libre',
        icon: <Type className="w-3.5 h-3.5" />,
        onSelect: () => {
          const newId = createId('txt');
          const page = layout.pages[menu.pageIndex];
          addCanvasElement(
            {
              id: newId,
              pageIndex: menu.pageIndex,
              pageId: page?.id ?? `page-${menu.pageIndex + 1}`,
              type: 'text',
              layerName: 'Zone de texte libre',
              xMm: 25,
              yMm: 45,
              widthMm: 95,
              heightMm: 28,
              rotationDeg: 0,
              zIndex: doc.elements.length + 1,
              opacity: 1,
              locked: false,
              visible: true,
              wrapMode: 'in-front',
              anchorType: 'page',
              fillColor: '#FFFFFF',
              strokeColor: 'transparent',
              strokeWidthPt: 0,
              borderRadiusMm: 2,
              textData: {
                runs: [{ text: '' }],
                align: 'left',
                verticalAlign: 'top',
                paddingMm: 2.5,
                lineHeight: 1.4,
              },
            },
            'Zone de texte libre'
          );
          setEditingElementId(newId);
          onClose();
        },
      });
    }

    items.push({
      id: 'flow-page-break',
      label: 'Insérer un saut de page',
      shortcut: 'Ctrl+Entrée',
      icon: <FilePlus2 className="w-3.5 h-3.5" />,
      onSelect: () => {
        insertBlockAfter(
          menu.blockId ?? null,
          {
            id: createId('blk'),
            sectionId: secId,
            type: 'page-break',
            styleId: 'body',
            runs: [],
          },
          'Saut de page'
        );
        showToast('Saut de page inséré');
        onClose();
      },
    });

    if (menu.kind === 'flow' && menu.blockId) {
      if (!isBreakBlock) {
        items.push(
          { type: 'separator', id: 'sep-flow-blk' },
          {
            id: 'flow-up',
            label: 'Monter ce bloc',
            icon: <ArrowUp className="w-3.5 h-3.5" />,
            onSelect: () => {
              moveFlowBlock(menu.blockId!, 'up');
              onClose();
            },
          },
          {
            id: 'flow-down',
            label: 'Descendre ce bloc',
            icon: <ArrowDown className="w-3.5 h-3.5" />,
            onSelect: () => {
              moveFlowBlock(menu.blockId!, 'down');
              onClose();
            },
          },
          {
            id: 'flow-detach',
            label: 'Déplacer librement (convertir)',
            icon: <Move className="w-3.5 h-3.5" />,
            onSelect: () => {
              detachFlowBlockToCanvas(menu.blockId!);
              onClose();
            },
          }
        );
      }
      items.push({
        id: 'flow-delete',
        label: isBreakBlock ? 'Supprimer ce saut' : 'Supprimer ce bloc',
        shortcut: 'Suppr',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        onSelect: () => {
          deleteBlock(menu.blockId!);
          onClose();
        },
      });
    }

    if (menu.kind === 'sheet') {
      const pageMeta = curPage?.meta;
      items.push(
        { type: 'separator', id: 'sep-page-opts' },
        {
          id: 'sheet-add-page',
          label: 'Ajouter une nouvelle page',
          icon: <FilePlus className="w-3.5 h-3.5" />,
          onSelect: () => {
            addStandalonePage();
            onClose();
          },
        },
        {
          id: 'sheet-toggle-header',
          label: pageMeta?.hideHeader ? 'Afficher l’en-tête' : 'Masquer l’en-tête',
          icon: pageMeta?.hideHeader ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />,
          onSelect: () => {
            togglePageMetaFlag(menu.pageIndex, 'hideHeader');
            onClose();
          },
        },
        {
          id: 'sheet-toggle-footer',
          label: pageMeta?.hideFooter ? 'Afficher le pied de page' : 'Masquer le pied de page',
          icon: pageMeta?.hideFooter ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />,
          onSelect: () => {
            togglePageMetaFlag(menu.pageIndex, 'hideFooter');
            onClose();
          },
        },
        {
          id: 'sheet-rulers',
          label: preferences.showRulers ? 'Masquer les règles' : 'Afficher les règles',
          icon: <Ruler className="w-3.5 h-3.5" />,
          onSelect: () => {
            updatePreferences({ showRulers: !preferences.showRulers });
            onClose();
          },
        },
        {
          id: 'sheet-grid',
          label: preferences.showGrid ? 'Masquer la grille' : 'Afficher la grille',
          icon: <Grid className="w-3.5 h-3.5" />,
          onSelect: () => {
            updatePreferences({ showGrid: !preferences.showGrid });
            onClose();
          },
        }
      );
    }

    items.push({ type: 'separator', id: 'sep-page-props' });

    if (menu.kind === 'flow' && flowBlock) {
      const flowLabelMap: Record<string, string> = {
        paragraph: 'Paragraphe',
        heading: 'Titre',
        'list-item': 'Liste',
        callout: 'Encadré',
        table: 'Tableau',
        equation: 'Équation',
        'image-inline': 'Image',
        toc: 'Sommaire',
        bibliography: 'Bibliographie',
        glossary: 'Glossaire',
        index: 'Index',
        'page-break': 'Saut de page',
        'column-break': 'Saut de colonne',
        'section-break': 'Saut de section',
      };
      items.push({
        type: 'heading',
        id: 'hd-flow-inspector',
        label: `Réglages sur le côté · ${flowLabelMap[flowBlock.type] ?? 'Bloc'}`,
      });

      if (flowBlock.type === 'callout') {
        items.push({
          id: 'flow-sec-content',
          label: 'Réglages de l’encadré',
          icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
          onSelect: () => openFlowSection(flowBlock.id, 'properties', 'content'),
        });
      } else if (flowBlock.type === 'image-inline') {
        items.push({
          id: 'flow-sec-content',
          label: 'Réglages de l’image',
          icon: <ImageIcon className="w-3.5 h-3.5" />,
          onSelect: () => openFlowSection(flowBlock.id, 'properties', 'content'),
        });
      } else if (flowBlock.type === 'toc') {
        items.push({
          id: 'flow-sec-content',
          label: 'Réglages du sommaire',
          icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
          onSelect: () => openFlowSection(flowBlock.id, 'properties', 'content'),
        });
      }

      if (!isBreakBlock && flowBlock.type !== 'image-inline') {
        items.push(
          {
            id: 'flow-sec-typo',
            label: 'Police & Typographie',
            icon: <Type className="w-3.5 h-3.5" />,
            onSelect: () => openFlowSection(flowBlock.id, 'typography', 'typography'),
          },
          {
            id: 'flow-sec-styles',
            label: 'Styles & Palette du livre',
            icon: <Paintbrush className="w-3.5 h-3.5" />,
            onSelect: () => openFlowSection(flowBlock.id, 'styles', 'styles'),
          }
        );
      }

      if (!isBreakBlock) {
        items.push({
          id: 'flow-sec-spacing',
          label: 'Espacements & Retraits',
          icon: <AlignLeft className="w-3.5 h-3.5" />,
          onSelect: () => openFlowSection(flowBlock.id, 'properties', 'spacing'),
        });
      } else {
        items.push(
          {
            id: 'flow-sec-page-fmt',
            label: 'Format & orientation de page',
            icon: <FileText className="w-3.5 h-3.5" />,
            onSelect: () => openPageSection('properties', 'page-format'),
          },
          {
            id: 'flow-sec-page-margins',
            label: 'Marges & repères',
            icon: <Ruler className="w-3.5 h-3.5" />,
            onSelect: () => openPageSection('properties', 'page-margins'),
          }
        );
      }
    } else {
      items.push(
        {
          type: 'heading',
          id: 'hd-sheet-inspector',
          label: `Réglages sur le côté · Page ${menu.pageIndex + 1}`,
        },
        {
          id: 'sheet-sec-format',
          label: 'Format & orientation de page',
          icon: <FileText className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('properties', 'page-format'),
        },
        {
          id: 'sheet-sec-margins',
          label: 'Marges & repères',
          icon: <Ruler className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('properties', 'page-margins'),
        },
        {
          id: 'sheet-sec-bg',
          label: 'Couleur, en-tête & pied de page',
          icon: <Palette className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('properties', 'page-background'),
        },
        {
          id: 'sheet-sec-typo',
          label: 'Police & Typographie du livre',
          icon: <Type className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('typography', 'typography'),
        },
        {
          id: 'sheet-sec-pairings',
          label: 'Duos de polices (Titre + Corps)',
          icon: <Sparkles className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('typography', 'font-pairings'),
        },
        {
          id: 'sheet-sec-palette',
          label: 'Palette de couleurs du livre',
          icon: <Palette className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('styles', 'palette'),
        },
        {
          id: 'sheet-sec-styles',
          label: 'Styles du livre',
          icon: <Paintbrush className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('styles', 'styles'),
        },
        {
          id: 'sheet-sec-layers',
          label: 'Calques de la page',
          icon: <Layers className="w-3.5 h-3.5" />,
          onSelect: () => openPageSection('layers', 'layers'),
        }
      );
    }
  }

  const actionableItems = items.filter((it): it is MenuEntry => !('type' in it));

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const enabledButtons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not([disabled])') ?? []
    );
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      if (menu.editableEl && menu.editableEl.isConnected) {
        restoreTextSelection();
      } else if (menu.openerEl && menu.openerEl.isConnected) {
        menu.openerEl.focus();
      }
      return;
    }
    if (enabledButtons.length === 0) return;

    const currentIdx = enabledButtons.indexOf(document.activeElement as HTMLButtonElement);
    const active = currentIdx >= 0 ? currentIdx : focusedIdx;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (active + 1) % enabledButtons.length;
      setFocusedIdx(next);
      enabledButtons[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (active - 1 + enabledButtons.length) % enabledButtons.length;
      setFocusedIdx(prev);
      enabledButtons[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFocusedIdx(0);
      enabledButtons[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = enabledButtons.length - 1;
      setFocusedIdx(last);
      enabledButtons[last]?.focus();
    }
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menu contextuel de l'éditeur"
      data-testid="bs-context-menu"
      onKeyDown={handleMenuKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos.left, top: pos.top }}
      className="no-print fixed z-[1000] min-w-[244px] max-w-[300px] max-h-[82vh] overflow-y-auto py-1.5 px-1 rounded-[8px] bg-[var(--bs-surface)] border border-[var(--bs-border)] shadow-[var(--bs-shadow-lg)] text-[12px] text-[var(--bs-text)] select-none"
    >
      {items.map((item) => {
        if ('type' in item) {
          if (item.type === 'heading') {
            return (
              <div
                key={item.id}
                className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--bs-muted)]"
              >
                {item.label}
              </div>
            );
          }
          return <div key={item.id} role="separator" className="my-1 border-t border-[var(--bs-border)]" />;
        }
        const entryIdx = actionableItems.findIndex((a) => a.id === item.id);
        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            tabIndex={entryIdx === 0 ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              if (!item.disabled) item.onSelect();
            }}
            className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-[5px] text-left transition outline-none ${
              item.disabled
                ? 'opacity-45 cursor-not-allowed'
                : item.danger
                ? 'text-[var(--bs-danger)] hover:bg-rose-50 dark:hover:bg-rose-950/50 focus-visible:bg-rose-50 dark:focus-visible:bg-rose-950/50'
                : 'hover:bg-[var(--bs-surface-alt)] focus-visible:bg-[var(--bs-surface-alt)]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0 truncate font-medium">
              {item.icon && <span className="shrink-0 opacity-80">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </span>
            {item.shortcut && (
              <span className="shrink-0 text-[10px] font-mono text-slate-400 dark:text-slate-500">
                {item.shortcut}
              </span>
            )}
          </button>
        );
      })}
    </div>,
    document.body
  );
};

export const EditorContextMenuHost: React.FC = () => {
  const {
    doc,
    activePageIndex,
    selectedBlockId,
    selectedElementIds,
  } = useBookStudio();
  const [menu, setMenu] = useState<ContextMenuState | null>(null);

  useEffect(() => {
    const onSetMenu = (ev: Event) => {
      const detail = (ev as CustomEvent<ContextMenuState | null>).detail;
      setMenu(detail ?? null);
    };

    const computeAnchorPoint = (anchorEl: HTMLElement | null) => {
      try {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const rangeRect = sel.getRangeAt(0).getBoundingClientRect();
          if (rangeRect && (rangeRect.width > 0 || rangeRect.height > 0 || rangeRect.left > 0 || rangeRect.top > 0)) {
            return { x: Math.round(rangeRect.left + 8), y: Math.round(rangeRect.bottom + 4) };
          }
        }
      } catch {
        // ignore selection geometry errors
      }
      if (anchorEl) {
        const rect = anchorEl.getBoundingClientRect();
        if (rect && (rect.width > 0 || rect.height > 0)) {
          return {
            x: Math.round(rect.left + Math.min(rect.width * 0.5, 120)),
            y: Math.round(rect.top + Math.min(rect.height * 0.5, 80)),
          };
        }
      }
      return { x: 280, y: 220 };
    };

    const onKeyboardContextMenu = () => {
      const activeEl = document.activeElement as HTMLElement | null;
      const editableEl = activeEl?.closest<HTMLElement>('[contenteditable="true"]') ?? null;
      const selectionRange = editableEl ? getSelectionCharRange(editableEl) : null;

      // Support Shift+F10 / Menu key on page thumbnails & chapters in LeftSidebar too
      const thumbNode = activeEl?.closest<HTMLElement>('[data-bs-page-thumb]') ?? null;
      if (thumbNode) {
        const idx = Number(thumbNode.getAttribute('data-bs-page-thumb'));
        if (Number.isFinite(idx)) {
          const pt = computeAnchorPoint(thumbNode);
          setMenu({ x: pt.x, y: pt.y, kind: 'page-thumb', pageIndex: idx, openerEl: thumbNode });
          return;
        }
      }

      const chapterNode = activeEl?.closest<HTMLElement>('[data-bs-chapter-id]') ?? null;
      if (chapterNode) {
        const chapterId = chapterNode.getAttribute('data-bs-chapter-id') ?? undefined;
        if (chapterId) {
          const pt = computeAnchorPoint(chapterNode);
          setMenu({ x: pt.x, y: pt.y, kind: 'chapter', pageIndex: activePageIndex, chapterId, openerEl: chapterNode });
          return;
        }
      }

      const activeCanvasNode = activeEl?.closest<HTMLElement>('[data-bs-canvas-element="true"]') ?? null;
      const primarySelectedId = selectedElementIds[0];
      const selectedCanvasNode =
        activeCanvasNode ??
        (primarySelectedId
          ? document.querySelector<HTMLElement>(`[data-bs-canvas-element="true"][data-element-id="${primarySelectedId}"]`)
          : null);
      const elementId = selectedCanvasNode?.getAttribute('data-element-id') || primarySelectedId;

      if (elementId && (activeCanvasNode || selectedElementIds.length > 0)) {
        const pt = computeAnchorPoint(editableEl ?? selectedCanvasNode);
        const targetPageIdx = doc.elements.find((e) => e.id === elementId)?.pageIndex ?? activePageIndex;
        setMenu({
          x: pt.x,
          y: pt.y,
          kind: 'element',
          pageIndex: targetPageIdx,
          elementId,
          editableEl,
          selectionRange,
          openerEl: selectedCanvasNode ?? activeEl,
        });
        return;
      }

      const flowNode = activeEl?.closest<HTMLElement>('[data-flow-block-id]') ?? null;
      const blockId = flowNode?.getAttribute('data-flow-block-id') ?? selectedBlockId ?? undefined;
      if (blockId) {
        const pt = computeAnchorPoint(editableEl ?? flowNode);
        setMenu({
          x: pt.x,
          y: pt.y,
          kind: 'flow',
          pageIndex: activePageIndex,
          blockId,
          editableEl,
          selectionRange,
          openerEl: flowNode ?? activeEl,
        });
        return;
      }

      const sheetEl =
        document.getElementById(`bs-page-${activePageIndex}`)?.querySelector<HTMLElement>('.bs-page-sheet') ?? null;
      const pt = computeAnchorPoint(sheetEl);
      setMenu({
        x: pt.x,
        y: pt.y,
        kind: 'sheet',
        pageIndex: activePageIndex,
        editableEl,
        selectionRange,
        openerEl: sheetEl ?? activeEl,
      });
    };

    window.addEventListener('bs:set-context-menu', onSetMenu);
    window.addEventListener('bs:open-context-menu', onKeyboardContextMenu);
    return () => {
      window.removeEventListener('bs:set-context-menu', onSetMenu);
      window.removeEventListener('bs:open-context-menu', onKeyboardContextMenu);
    };
  }, [activePageIndex, doc.elements, selectedBlockId, selectedElementIds]);

  const handleClose = React.useCallback(() => setMenu(null), []);

  return <EditorContextMenu menu={menu} onClose={handleClose} />;
};
