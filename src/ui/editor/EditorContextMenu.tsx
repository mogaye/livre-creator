import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDown,
  ArrowUp,
  BringToFront,
  Clipboard,
  Copy,
  Edit3,
  FilePlus2,
  Group,
  Lock,
  Move,
  Palette,
  Scissors,
  SendToBack,
  SlidersHorizontal,
  Square,
  TextSelect,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { createId } from '../../core/model/defaults';
import { setSelectionCharRange } from '../../core/editorial/inlineRichText';
import { useBookStudio } from '../../state/useBookStudio';

export interface ContextMenuState {
  x: number;
  y: number;
  kind: 'element' | 'flow' | 'sheet';
  pageIndex: number;
  elementId?: string;
  blockId?: string;
  editableEl?: HTMLElement | null;
  selectionRange?: { start: number; end: number } | null;
  openerEl?: HTMLElement | null;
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

type MenuItemOrSeparator = MenuEntry | { type: 'separator'; id: string };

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
    selectedElementIds,
    editingElementId,
    setEditingElementId,
    setSelectedBlockId,
    setSelectedElementIds,
    updateCanvasElement,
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
    insertBlockAfter,
    moveFlowBlock,
    detachFlowBlockToCanvas,
    deleteBlock,
    setActiveModal,
    setRightTab,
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
    const mw = rect?.width || 248;
    const mh = rect?.height || 360;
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
        label: isEditingThis ? 'Quitter l’édition' : 'Modifier le texte',
        shortcut: isEditingThis ? 'Échap' : 'F2',
        icon: <Edit3 className="w-3.5 h-3.5" />,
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

    if (el.type === 'callout' || el.type === 'text' || el.type === 'equation') {
      items.push(
        {
          id: 'el-font-inc',
          label: 'Agrandir le texte',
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
          label: 'Réduire le texte',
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
        label: hasBorder ? 'Retirer le contour' : 'Ajouter un contour',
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
        label: isTransp ? 'Fond opaque' : 'Fond transparent',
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

    items.push(
      {
        id: 'el-props',
        label: 'Propriétés détaillées',
        icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
        onSelect: () => {
          setRightTab('properties');
          updatePreferences({ rightPanelOpen: true });
          onClose();
        },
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
  } else {
    const hasEditableField = Boolean(menu.editableEl && menu.editableEl.isConnected);
    const curPage = layout.pages[menu.pageIndex];
    const secId = curPage?.sectionId ?? doc.sections[0]?.id ?? 'sec-1';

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

    items.push({
      id: 'flow-paste',
      label: menu.kind === 'sheet' ? 'Coller sur la page' : 'Coller ici',
      shortcut: 'Ctrl+V',
      icon: <Clipboard className="w-3.5 h-3.5" />,
      onSelect: () => {
        void handleTextPaste();
      },
    });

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

    items.push({ type: 'separator', id: 'sep-flow-struct' });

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
      items.push(
        { type: 'separator', id: 'sep-flow-blk' },
        {
          id: 'flow-up',
          label: 'Monter le bloc',
          icon: <ArrowUp className="w-3.5 h-3.5" />,
          onSelect: () => {
            moveFlowBlock(menu.blockId!, 'up');
            onClose();
          },
        },
        {
          id: 'flow-down',
          label: 'Descendre le bloc',
          icon: <ArrowDown className="w-3.5 h-3.5" />,
          onSelect: () => {
            moveFlowBlock(menu.blockId!, 'down');
            onClose();
          },
        },
        {
          id: 'flow-detach',
          label: 'Convertir en élément libre',
          icon: <Move className="w-3.5 h-3.5" />,
          onSelect: () => {
            detachFlowBlockToCanvas(menu.blockId!);
            onClose();
          },
        },
        {
          id: 'flow-delete',
          label: 'Supprimer le bloc',
          shortcut: 'Suppr',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => {
            deleteBlock(menu.blockId!);
            onClose();
          },
        }
      );
    }

    items.push(
      { type: 'separator', id: 'sep-page-props' },
      {
        id: 'sheet-props',
        label: 'Propriétés de la page',
        icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
        onSelect: () => {
          setRightTab('properties');
          updatePreferences({ rightPanelOpen: true });
          onClose();
        },
      }
    );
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
      className="no-print fixed z-[1000] min-w-[236px] max-w-[290px] max-h-[82vh] overflow-y-auto py-1.5 px-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-[12px] text-slate-800 dark:text-slate-100 select-none"
    >
      {items.map((item) => {
        if ('type' in item) {
          return <div key={item.id} role="separator" className="my-1 border-t border-slate-200/80 dark:border-slate-700/80" />;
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
            className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-left transition outline-none ${
              item.disabled
                ? 'opacity-45 cursor-not-allowed'
                : item.danger
                ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 focus-visible:bg-rose-50 dark:focus-visible:bg-rose-950/50'
                : 'hover:bg-blue-50 dark:hover:bg-slate-800 focus-visible:bg-blue-50 dark:focus-visible:bg-slate-800'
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
