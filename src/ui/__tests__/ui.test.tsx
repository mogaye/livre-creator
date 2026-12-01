import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { App } from '../../App';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
}

describe('BookStudio UI End-to-End Smoke Tests', () => {
  it('renders Dashboard, opens sample textbook into 5-zone editor, switches ribbon tabs and opens Cover Studio', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    expect(container.textContent).toContain('BookStudio');
    expect(container.textContent).toContain('Démarrer une création');
    expect(container.textContent).toContain('Mathématiques');

    // Ouvrir le premier projet via son bouton "Ouvrir"
    const openBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Ouvrir');
    expect(openBtn).toBeDefined();
    await act(async () => {
      openBtn!.click();
    });
    await flush();

    // Vérifier la présence des 14 onglets du ruban
    for (const tabLabel of ['Accueil', 'Insertion', 'Mise en page', 'Conception', 'Dessin', 'Formes', 'Images', 'Tableaux', 'Graphiques', 'Références', 'Révision', 'Affichage', 'Animation et présentation', 'Exportation']) {
      expect(container.textContent).toContain(tabLabel);
    }

    // Basculer sur l'onglet Conception
    const designTab = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Conception');
    await act(async () => {
      designTab!.click();
    });
    expect(container.textContent).toContain('Académique classique');
    expect(container.textContent).toContain('Coloré et pédagogique');

    // Tester zoom et dézoom de la feuille dans la barre d'état + raccourcis clavier
    const getSheetWidth = () =>
      Number.parseFloat((container.querySelector('.bs-page-sheet') as HTMLElement | null)?.style.width || '0');
    const zoomInBtn = container.querySelector('button[aria-label="Zoomer"]') as HTMLButtonElement | null;
    const zoomOutBtn = container.querySelector('button[aria-label="Dézoomer"]') as HTMLButtonElement | null;
    const zoomResetBtn = container.querySelector('button[aria-label="Réinitialiser le zoom à 100%"]') as HTMLButtonElement | null;
    const zoomSelect = container.querySelector('select[aria-label="Préréglages de zoom"]') as HTMLSelectElement | null;

    expect(zoomInBtn).not.toBeNull();
    expect(zoomOutBtn).not.toBeNull();
    expect(zoomResetBtn).not.toBeNull();
    expect(zoomSelect).not.toBeNull();

    const widthBefore = getSheetWidth();
    await act(async () => {
      zoomInBtn!.click();
    });
    const widthZoomedIn = getSheetWidth();
    expect(widthZoomedIn).toBeGreaterThan(widthBefore);

    await act(async () => {
      zoomOutBtn!.click();
      zoomOutBtn!.click();
    });
    const widthZoomedOut = getSheetWidth();
    expect(widthZoomedOut).toBeLessThan(widthBefore);

    await act(async () => {
      zoomResetBtn!.click();
    });
    expect(zoomSelect!.value).toBe('100');

    // Raccourcis clavier Ctrl+- et Ctrl+0
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', ctrlKey: true }));
    });
    expect(zoomSelect!.value).toBe('90');
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', ctrlKey: true }));
    });
    expect(zoomSelect!.value).toBe('100');

    // Cliquer sur le fond de la page active pour afficher les propriétés "Page active" dans l'inspecteur droit
    const pageSheet = container.querySelector('.bs-page-sheet') as HTMLElement | null;
    expect(pageSheet).not.toBeNull();
    await act(async () => {
      pageSheet!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });

    const setSelectValue = (el: HTMLSelectElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const getSheetDims = () => {
      const el = container.querySelector('.bs-page-sheet') as HTMLElement | null;
      return {
        w: Number.parseFloat(el?.style.width || '0'),
        h: Number.parseFloat(el?.style.height || '0'),
      };
    };
    const footerFormatSelect = container.querySelector('select[aria-label="Format de page"]') as HTMLSelectElement | null;
    const inspectorFormatSelect = container.querySelector('select[aria-label="Format de la page active"]') as HTMLSelectElement | null;
    const orientationBtn = container.querySelector('button[aria-label="Orientation de la page"]') as HTMLButtonElement | null;
    expect(footerFormatSelect).not.toBeNull();
    expect(inspectorFormatSelect).not.toBeNull();
    expect(orientationBtn).not.toBeNull();

    await act(async () => {
      setSelectValue(footerFormatSelect!, 'A4');
    });
    const a4Dims = getSheetDims();
    expect(a4Dims.w).toBeCloseTo((210 * 96) / 25.4, 1);
    expect(inspectorFormatSelect!.value).toBe('A4');

    await act(async () => {
      setSelectValue(footerFormatSelect!, 'A5');
    });
    const a5Dims = getSheetDims();
    expect(a5Dims.w).toBeLessThan(a4Dims.w);
    expect(inspectorFormatSelect!.value).toBe('A5');

    await act(async () => {
      setSelectValue(footerFormatSelect!, 'A3');
    });
    const a3Dims = getSheetDims();
    expect(a3Dims.w).toBeGreaterThan(a4Dims.w);

    await act(async () => {
      orientationBtn!.click();
    });
    const a3LandscapeDims = getSheetDims();
    expect(a3LandscapeDims.w).toBeCloseTo(a3Dims.h, 1);
    expect(a3LandscapeDims.h).toBeCloseTo(a3Dims.w, 1);

    // Vérifier aussi l'onglet Mise en page du ruban
    const layoutTab = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Mise en page');
    await act(async () => {
      layoutTab!.click();
    });
    const ribbonFormatSelect = container.querySelector('select[aria-label="Format de page (ruban)"]') as HTMLSelectElement | null;
    expect(ribbonFormatSelect).not.toBeNull();
    expect(ribbonFormatSelect!.value).toBe('A3');

    await act(async () => {
      orientationBtn!.click();
      setSelectValue(footerFormatSelect!, 'A4');
    });

    // Ouvrir le Studio Couverture et vérifier reliure/grammage + zoom aperçu
    const coverBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Couverture'));
    await act(async () => {
      coverBtn!.click();
    });
    expect(container.textContent).toContain('Studio de Couverture à plat');
    expect(container.querySelector('select[aria-label="Type de reliure"]')).not.toBeNull();
    expect(container.querySelector('input[aria-label="Grammage papier"]')).not.toBeNull();

    const coverZoomIn = container.querySelector('button[aria-label="Zoomer l\'aperçu couverture"]') as HTMLButtonElement | null;
    const coverStage = container.querySelector('[data-testid="cover-preview-stage"]') as HTMLElement | null;
    expect(coverZoomIn).not.toBeNull();
    expect(coverStage).not.toBeNull();
    await act(async () => {
      coverZoomIn!.click();
    });
    expect(coverStage!.style.transform).toContain('scale(1.1)');

    // Tester le repli des panneaux et du ruban via Mode Focus
    const closeCoverBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.querySelector('svg.lucide-x')
    );
    if (closeCoverBtn) {
      await act(async () => {
        closeCoverBtn.click();
      });
    }

    // Revenir sur le mode Navigation du panneau gauche puis tester Sections (options en-têtes/pieds)
    const navModeBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Navigation');
    expect(navModeBtn).toBeDefined();
    await act(async () => {
      navModeBtn!.click();
    });
    const sectionsTabBtn = container.querySelector('button[title="Sections"]') as HTMLButtonElement | null;
    expect(sectionsTabBtn).not.toBeNull();
    await act(async () => {
      sectionsTabBtn!.click();
    });
    const expandSecBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('En-têtes, pieds & options')
    );
    expect(expandSecBtn).toBeDefined();
    await act(async () => {
      expandSecBtn!.click();
    });
    expect(container.textContent).toContain('Redémarrer numérotation de page');
    expect(container.textContent).toContain('En-tête/pied distinct (pages paires/impaires)');

    const collapseLeftBtn = container.querySelector('button[title="Replier ce panneau pour élargir la page"]') as HTMLButtonElement | null;
    expect(collapseLeftBtn).not.toBeNull();
    await act(async () => {
      collapseLeftBtn!.click();
    });
    expect(container.querySelector('button[title="Déplier le panneau de navigation"]')).not.toBeNull();

    const collapseRightBtn = container.querySelector('button[title="Replier le panneau droit"]') as HTMLButtonElement | null;
    expect(collapseRightBtn).not.toBeNull();
    await act(async () => {
      collapseRightBtn!.click();
    });
    expect(container.querySelector('button[title="Déplier le panneau des propriétés"]')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
