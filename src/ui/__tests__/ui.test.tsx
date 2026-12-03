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
  it('renders Dashboard with no pre-created books, opens Modèle 1 into 5-zone editor, switches ribbon tabs and opens Cover Studio', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    expect(container.textContent).toContain('BookStudio');
    expect(container.textContent).toContain('Démarrer une création');
    expect(container.textContent).toContain('Modèles de manuel scolaire');
    expect(container.textContent).toContain('Nouveau livre');
    expect(container.textContent).toContain('Manuel scolaire');
    expect(container.textContent).toContain('Aucun ouvrage dans cette vue');
    expect(container.textContent).not.toContain('Mathématiques');
    expect(container.textContent).not.toContain('Les Heures Silencieuses');
    for (let i = 1; i <= 10; i++) {
      expect(container.textContent).toContain(`Modèle ${i}`);
    }
    expect(container.querySelector('.bs-home-canvas')).not.toBeNull();

    // Ouvrir le Modèle 1 depuis les modèles de manuel scolaire
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    const setSelectValue = (el: HTMLSelectElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    expect(container.querySelector('.bs-edit-shell')).not.toBeNull();

    const categorySelect = container.querySelector(
      'select[aria-label="Type d\'ouvrage et interface"]'
    ) as HTMLSelectElement | null;
    expect(categorySelect).not.toBeNull();

    // Vérifier que les bandes/boutons supprimés ne sont plus dans le header, le ruban ni en pied de page
    expect(container.querySelector('main footer')).toBeNull();
    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    expect(header!.textContent).not.toContain('Zone de texte');
    expect(header!.textContent).not.toContain('Assistant IA');
    expect(header!.textContent).not.toContain('Prépresse');
    expect(header!.textContent).not.toContain('Aperçu');
    expect(header!.textContent).not.toContain('Double page');

    // S'assurer que l'interface Littérature masque la pédagogie et n'affiche que les onglets adaptés
    if (categorySelect!.value !== 'litterature') {
      await act(async () => {
        setSelectValue(categorySelect!, 'litterature');
      });
    }
    expect(categorySelect!.value).toBe('litterature');
    expect(container.textContent).toContain('Accueil');
    expect(container.textContent).toContain('Références');
    const ribbonNav = container.querySelector('nav');
    expect(ribbonNav).not.toBeNull();
    const ribbonNavText = ribbonNav!.textContent ?? '';
    expect(ribbonNavText).not.toContain('Dessin');
    expect(ribbonNavText).not.toContain('Graphiques');
    expect(ribbonNavText).not.toContain('Animation et présentation');
    expect(ribbonNavText).not.toContain('Tous les outils');
    expect(ribbonNavText).not.toContain('Interface adaptée');
    expect(ribbonNavText).not.toContain('Outils côté');
    expect(ribbonNavText).not.toContain('Masquer outils');

    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    expect(insertionTab).toBeDefined();
    await act(async () => {
      insertionTab!.click();
    });
    const leftPanel = container.querySelector('aside');
    expect(leftPanel?.textContent).toContain('Éléments littéraires');
    expect(leftPanel?.textContent).toContain('Épigraphe / Citation');
    expect(leftPanel?.textContent).not.toContain('Encadrés pédagogiques');
    expect(leftPanel?.textContent).not.toContain('À retenir');

    // Vérifier le bouton permettant d'afficher temporairement les 14 onglets complets puis de revenir
    const toggleAllToolsBtn = container.querySelector(
      'button[aria-label="Basculer tous les outils du ruban"]'
    ) as HTMLButtonElement | null;
    expect(toggleAllToolsBtn).not.toBeNull();
    await act(async () => {
      toggleAllToolsBtn!.click();
    });
    for (const tabLabel of [
      'Accueil',
      'Insertion',
      'Mise en page',
      'Conception',
      'Dessin',
      'Formes',
      'Images',
      'Tableaux',
      'Graphiques',
      'Références',
      'Révision',
      'Affichage',
      'Animation et présentation',
      'Exportation',
    ]) {
      expect(container.textContent).toContain(tabLabel);
    }
    await act(async () => {
      toggleAllToolsBtn!.click();
    });

    // Interface Magazine : colonnes rédaction
    await act(async () => {
      setSelectValue(categorySelect!, 'magazines');
    });
    const homeTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Accueil'
    );
    await act(async () => {
      homeTab!.click();
    });
    expect(container.textContent).toContain('Colonnes rédaction');

    // Interface Présentation visuelle : onglet Animation + Diapos dans Navigation
    await act(async () => {
      setSelectValue(categorySelect!, 'presentations-visuelles');
    });
    expect(container.querySelector('nav')?.textContent).toContain(
      'Animation et présentation'
    );
    const navPreviewBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Navigation'
    );
    await act(async () => {
      navPreviewBtn!.click();
    });
    expect(container.textContent).toContain('Diapos');

    // Basculer sur Livres scolaires et vérifier les encadrés pédagogiques
    await act(async () => {
      setSelectValue(categorySelect!, 'livres-scolaires');
    });
    const insertionSchoolTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    await act(async () => {
      insertionSchoolTab!.click();
    });
    expect(container.querySelector('aside')?.textContent).toContain('Encadrés pédagogiques');
    expect(container.querySelector('aside')?.textContent).toContain('À retenir');

    // Basculer sur l'onglet Conception
    const designTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Conception'
    );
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

    const getSheetDims = () => {
      const el = container.querySelector('.bs-page-sheet') as HTMLElement | null;
      return {
        w: Number.parseFloat(el?.style.width || '0'),
        h: Number.parseFloat(el?.style.height || '0'),
      };
    };
    const inspectorFormatSelect = container.querySelector('select[aria-label="Format de la page active"]') as HTMLSelectElement | null;
    const orientationBtn = container.querySelector('button[aria-label="Orientation de la page"]') as HTMLButtonElement | null;
    expect(inspectorFormatSelect).not.toBeNull();
    expect(orientationBtn).not.toBeNull();

    await act(async () => {
      setSelectValue(inspectorFormatSelect!, 'A4');
    });
    const a4Dims = getSheetDims();
    expect(a4Dims.w).toBeCloseTo((210 * 96) / 25.4, 1);
    expect(inspectorFormatSelect!.value).toBe('A4');

    await act(async () => {
      setSelectValue(inspectorFormatSelect!, 'A5');
    });
    const a5Dims = getSheetDims();
    expect(a5Dims.w).toBeLessThan(a4Dims.w);
    expect(inspectorFormatSelect!.value).toBe('A5');

    await act(async () => {
      setSelectValue(inspectorFormatSelect!, 'A3');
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
      setSelectValue(inspectorFormatSelect!, 'A4');
    });

    // Vérifier que Assistant IA, Prépresse et Mode Focus restent accessibles dans les onglets latéraux
    const accueilBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Accueil');
    await act(async () => {
      accueilBtn!.click();
    });
    expect(container.querySelector('aside')?.textContent).toContain('Assistant IA');
    expect(container.querySelector('aside')?.textContent).toContain('Prépresse');

    const affichageBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Affichage');
    await act(async () => {
      affichageBtn!.click();
    });
    expect(container.querySelector('aside')?.textContent).toContain('Mode Focus');
    expect(container.querySelector('aside')?.textContent).toContain('Vis-à-vis');

    // Ouvrir le Studio Couverture et vérifier reliure/grammage + zoom aperçu
    const coverBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Couverture'));
    await act(async () => {
      coverBtn!.click();
    });
    expect(container.textContent).toContain('Studio de Couverture à plat');
    expect(container.querySelector('.bs-win-matrix')).not.toBeNull();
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
    const leftRail = container.querySelector('aside[aria-label="Barre d\'icônes navigation"]');
    expect(leftRail).not.toBeNull();
    expect(leftRail!.querySelector('button[title="Déplier le panneau de navigation"]')).not.toBeNull();
    expect(leftRail!.querySelector('button[title="Chapitres"]')).not.toBeNull();

    const collapseRightBtn = container.querySelector('button[title="Replier le panneau droit"]') as HTMLButtonElement | null;
    expect(collapseRightBtn).not.toBeNull();
    await act(async () => {
      collapseRightBtn!.click();
    });
    const rightRail = container.querySelector('aside[aria-label="Barre d\'icônes inspecteur"]');
    expect(rightRail).not.toBeNull();
    expect(rightRail!.querySelector('button[title="Déplier le panneau des propriétés"]')).not.toBeNull();
    expect(rightRail!.querySelector('button[title="Propriétés"]')).not.toBeNull();
    expect(rightRail!.querySelector('button[title="Styles"]')).not.toBeNull();
    expect(rightRail!.querySelector('button[title="Calques"]')).not.toBeNull();

    // Cliquer sur une icône de la barre repliée ré-ouvre le panneau correspondant
    await act(async () => {
      (rightRail!.querySelector('button[title="Styles"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('aside[aria-label="Barre d\'icônes inspecteur"]')).toBeNull();
    expect(container.textContent).toContain('Styles du livre');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('provides >500 modifiable-color icons in Insertion, inserts an icon onto the page, and updates its color in RightInspector', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    expect(insertionTab).toBeDefined();
    await act(async () => {
      insertionTab!.click();
    });

    const leftPanel = container.querySelector('aside');
    expect(leftPanel?.textContent).toContain('Icônes d’illustration');
    const countMatch = leftPanel?.textContent?.match(/Icônes d’illustration\s*\((\d+)\)/);
    expect(countMatch).not.toBeNull();
    expect(Number(countMatch![1])).toBeGreaterThan(500);

    const swatchRed = container.querySelector('button[aria-label="Couleur Rouge"]') as HTMLButtonElement | null;
    expect(swatchRed).not.toBeNull();
    await act(async () => {
      swatchRed!.click();
    });

    const searchInput = container.querySelector('input[aria-label="Rechercher une icône"]') as HTMLInputElement | null;
    expect(searchInput).not.toBeNull();
    const setInputValue = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    await act(async () => {
      setInputValue(searchInput!, 'crayon');
    });

    const pencilBtn = container.querySelector('button[aria-label="Insérer l\'icône Pencil"]') as HTMLButtonElement | null;
    expect(pencilBtn).not.toBeNull();
    expect(pencilBtn!.querySelector('svg')?.getAttribute('stroke')).toBe('#DC2626');

    await act(async () => {
      pencilBtn!.click();
    });

    const pageSheet = container.querySelector('.bs-page-sheet');
    expect(pageSheet).not.toBeNull();
    expect(pageSheet!.querySelector('svg.lucide-pencil')?.getAttribute('stroke')).toBe('#DC2626');

    // Modifier la couleur depuis l'inspecteur droit
    const applyCobalt = container.querySelector('button[aria-label="Appliquer couleur Bleu cobalt"]') as HTMLButtonElement | null;
    expect(applyCobalt).not.toBeNull();
    await act(async () => {
      applyCobalt!.click();
    });
    expect(pageSheet!.querySelector('svg.lucide-pencil')?.getAttribute('stroke')).toBe('#2563EB');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

