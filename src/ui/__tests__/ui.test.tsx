import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { App } from '../../App';
import { importFileToDocument } from '../../core/import/documentImporter';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
}

async function openModelsSection(container: HTMLElement) {
  const modelsBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === 'Modèles'
  );
  expect(modelsBtn).toBeDefined();
  await act(async () => {
    modelsBtn!.click();
  });
  await flush();
  return modelsBtn!;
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
    expect(container.textContent).toContain('Importer fichier');
    for (const label of ['Plein écran', 'Mode sombre', 'Modèles', 'Importer fichier']) {
      const btn = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
      expect(btn).not.toBeNull();
      expect(btn!.className).toContain('group');
      expect(btn!.innerHTML).toContain('group-hover:opacity-100');
    }
    expect(container.textContent).not.toContain('Document vierge');
    expect(container.textContent).not.toContain('Bibliothèque :');
    // Les modèles ne doivent pas apparaître avant de cliquer sur le bouton Modèles
    expect(container.textContent).not.toContain('Modèles de manuel scolaire');
    expect(container.textContent).not.toContain('Modèle 1');
    expect(container.textContent).toContain('Types de livres pris en charge');
    expect(container.textContent).not.toContain('800');
    expect(container.textContent).not.toContain('500');
    expect(container.textContent).toContain('Manuel scolaire');
    expect(container.textContent).toContain('Jeux de société');
    expect(container.textContent).toContain('Marchés financiers');
    expect(container.textContent).toContain('Augmenté avec QR codes');
    expect(container.textContent).toContain('Choral');
    expect(container.textContent).toContain('Aucun ouvrage dans cette vue');
    const marqueeCatalog = container.querySelector('[aria-label="Liste défilante horizontale des types de livres"]');
    expect(marqueeCatalog).not.toBeNull();
    expect(marqueeCatalog!.className).toContain('pointer-events-none');
    expect(marqueeCatalog!.className).toContain('sticky');
    expect(marqueeCatalog!.className).toContain('bottom-0');
    expect(marqueeCatalog!.className).not.toContain('bs-home-inset');
    expect(container.querySelector('main')?.contains(marqueeCatalog!)).toBe(false);
    expect(marqueeCatalog!.querySelectorAll('button').length).toBe(0);
    expect(marqueeCatalog!.querySelectorAll('.bs-marquee-track-left').length).toBe(1);
    expect(marqueeCatalog!.querySelectorAll('.bs-marquee-track-right').length).toBe(0);
    const bookTypeItems = marqueeCatalog!.querySelectorAll('[data-book-type-item="true"]');
    expect(bookTypeItems.length).toBe(800);
    expect(bookTypeItems[0].className).not.toContain('bs-home-card');
    expect(bookTypeItems[0].querySelector('svg')).not.toBeNull();
    expect(bookTypeItems[799].querySelector('svg')).not.toBeNull();
    for (const item of Array.from(bookTypeItems)) {
      const txt = item.textContent?.trim() ?? '';
      expect(txt.length).toBeGreaterThan(0);
      expect(txt).not.toMatch(/^(?:Livre|Roman)\b/i);
      expect(txt).not.toMatch(/^(?:Récit|Recueil|Manuel|Guide|Cahier)\s+(?:de|d['’]|sur)\b/i);
    }
    const firstThreeLabels = Array.from(bookTypeItems)
      .slice(0, 3)
      .map((el) => el.textContent?.trim());
    expect(firstThreeLabels).not.toEqual(['Classique', 'Contemporain', 'Historique']);
    const mainText = container.querySelector('main')?.textContent ?? '';
    expect(mainText).not.toContain('Mathématiques');
    expect(mainText).not.toContain('Les Heures Silencieuses');
    expect(container.querySelector('button[aria-label="Vue liste"]')?.className).toContain('text-blue-600');
    expect(container.querySelector('.bs-home-canvas')).not.toBeNull();

    // Cliquer sur le bouton Modèles fait apparaître les 10 modèles de manuel scolaire
    await openModelsSection(container);
    expect(container.textContent).toContain('Modèles de manuel scolaire');
    for (let i = 1; i <= 10; i++) {
      expect(container.textContent).toContain(`Modèle ${i}`);
    }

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

    // Vérifier une seule barre unifiée en haut (header contient nav), Couverture collé à Exportation puis Coller texte, et petites icônes au bord
    expect(container.querySelector('main footer')).toBeNull();
    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    expect(header!.className).toContain('h-9');
    expect(header!.className).not.toContain('flex-wrap');
    expect(header!.querySelector('select[aria-label="Type d\'ouvrage et interface"]')).toBeNull();
    expect(header!.textContent).not.toContain('Zone de texte');
    expect(header!.textContent).not.toContain('Assistant IA');
    expect(header!.textContent).not.toContain('Prépresse');
    expect(header!.textContent).not.toContain('Aperçu');
    expect(header!.textContent).not.toContain('Double page');

    const initialNav = header!.querySelector('nav');
    expect(initialNav).not.toBeNull();
    expect(header!.contains(initialNav)).toBe(true);
    const headerButtons = Array.from(header!.querySelectorAll<HTMLButtonElement>('button')).map(
      (b) => b.textContent?.trim() || b.getAttribute('aria-label') || ''
    );
    const expIdx = headerButtons.indexOf('Exportation');
    const covIdx = headerButtons.indexOf('Couverture');
    const pasteIdx = headerButtons.indexOf('Coller texte');
    expect(expIdx).toBeGreaterThan(-1);
    expect(covIdx).toBe(expIdx + 1);
    expect(pasteIdx).toBe(covIdx + 1);
    expect(header!.querySelector('button[aria-label="Exporter"]')).not.toBeNull();
    expect(header!.querySelector('button[aria-label="Annuler"]')).not.toBeNull();
    expect(header!.querySelector('button[title="Paramètres et préférences"]')).not.toBeNull();

    const switchCategoryViaPrefs = async (cat: string) => {
      const prefsBtn = container.querySelector<HTMLButtonElement>('button[title="Paramètres et préférences"]');
      expect(prefsBtn).not.toBeNull();
      await act(async () => {
        prefsBtn!.click();
      });
      await flush();
      const sel = container.querySelector(
        'select[aria-label="Type d\'ouvrage et interface"]'
      ) as HTMLSelectElement | null;
      expect(sel).not.toBeNull();
      if (sel!.value !== cat) {
        await act(async () => {
          setSelectValue(sel!, cat);
        });
      }
      expect(sel!.value).toBe(cat);
      const closePrefsBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Fermer la fenêtre"]');
      expect(closePrefsBtn).not.toBeNull();
      await act(async () => {
        closePrefsBtn!.click();
      });
      await flush();
      return sel!.value;
    };

    // S'assurer que l'interface Littérature masque la pédagogie et n'affiche que les onglets adaptés
    await switchCategoryViaPrefs('litterature');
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
    await switchCategoryViaPrefs('magazines');
    const homeTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Accueil'
    );
    await act(async () => {
      homeTab!.click();
    });
    expect(container.textContent).toContain('Colonnes rédaction');

    // Interface Présentation visuelle : onglet Animation + Diapos dans Navigation
    await switchCategoryViaPrefs('presentations-visuelles');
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
    await switchCategoryViaPrefs('livres-scolaires');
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
    expect(container.textContent).toContain('L’Écho du Silence');
    expect(container.textContent).toContain('Jardin Secret');
    expect(container.textContent).toContain('Lumière Collector');

    const jardinBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Jardin Secret')
    );
    expect(jardinBtn).toBeDefined();
    await act(async () => {
      jardinBtn!.click();
    });
    const backLayoutSelect = container.querySelector(
      'select[aria-label="Mise en page 4e de couverture"]'
    ) as HTMLSelectElement | null;
    expect(backLayoutSelect).not.toBeNull();
    expect(backLayoutSelect!.value).toBe('parchment-split');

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
  }, 15000);

  it('provides >500 modifiable-color icons in Insertion, inserts an icon onto the page, and updates its color in RightInspector', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    await openModelsSection(container);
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

  it('opens PasteBookModal from compact TopBar button, preserves bold/italic/underline/line breaks and fills novel pages automatically', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    const pasteBtn = container.querySelector(
      'button[aria-label="Coller un texte dans le livre"]'
    ) as HTMLButtonElement | null;
    expect(pasteBtn).not.toBeNull();

    await act(async () => {
      pasteBtn!.click();
    });
    await flush();

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    const pastePage = container.querySelector('[data-paste-book-page="true"]');
    expect(pastePage).not.toBeNull();
    expect(pastePage!.textContent).toContain('Interface Roman uniquement');

    const textbox = pastePage!.querySelector('[role="textbox"]') as HTMLDivElement | null;
    expect(textbox).not.toBeNull();

    const longBody = Array.from(
      { length: 45 },
      (_, i) =>
        `Paragraphe ${i + 1} du roman : il marchait dans la rue silencieuse sous la pluie d'automne.`
    )
      .map((p) => `<p>${p}</p>`)
      .join('');

    const htmlPayload =
      '<p>Chapitre 1 : La Nuit</p>' +
      '<p>Mot en <strong>gras</strong>, mot en <em>italique</em>, mot <u>souligné</u>.<br>Ligne suivante après retour à la ligne.</p>' +
      longBody;

    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/html' ? htmlPayload : ''),
      };
      textbox!.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    // Aperçu visuel feuille par feuille affiché avant d'appliquer au livre
    expect(pastePage!.querySelectorAll('[data-paste-sheet-preview="true"]').length).toBeGreaterThanOrEqual(2);

    const applyBtn = Array.from(pastePage!.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Mettre dans le livre')
    );
    expect(applyBtn).toBeDefined();
    expect(applyBtn!.disabled).toBe(false);

    await act(async () => {
      applyBtn!.click();
    });
    await flush();

    expect(container.querySelector('[data-paste-book-page="true"]')).toBeNull();
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    // Vérifier que le profil est bien passé en littérature ("Coller roman" dans TopBar)
    expect(container.querySelector('header')?.textContent).toContain('Coller roman');

    const sheets = container.querySelectorAll('.bs-page-sheet');
    expect(sheets.length).toBeGreaterThanOrEqual(2);

    const firstSheetHtml = sheets[0].innerHTML;
    expect(firstSheetHtml).toContain('gras');
    expect(firstSheetHtml).toContain('italique');
    expect(firstSheetHtml).toContain('souligné');
    expect(firstSheetHtml).toContain('font-weight: 700');
    expect(firstSheetHtml).toContain('font-style: italic');
    expect(firstSheetHtml).toContain('text-decoration: underline');
    expect(sheets[0].textContent).toContain('Ligne suivante après retour à la ligne.');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('writes and pastes directly on the sheet without text boxes, and deletes words while preserving bold/italic/underline', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    // Créer un nouveau livre vierge (via Nouveau projet -> Document vierge)
    const newProjBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Nouveau projet')
    );
    expect(newProjBtn).toBeDefined();
    await act(async () => {
      newProjBtn!.click();
    });
    await flush();

    const blankTabBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Document vierge')
    );
    expect(blankTabBtn).toBeDefined();
    await act(async () => {
      blankTabBtn!.click();
    });
    await flush();

    const createBlankBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Créer le document vierge')
    );
    expect(createBlankBtn).toBeDefined();
    await act(async () => {
      createBlankBtn!.click();
    });
    await flush();

    const sheet = container.querySelector('.bs-page-sheet') as HTMLDivElement | null;
    expect(sheet).not.toBeNull();

    // Coller directement sur la feuille (sans passer par une zone de texte flottante)
    const pastedHtml =
      '<p>Le mot inutile et <strong>gras</strong>, <em>italique</em>, <u>souligné</u>.<br>Seconde ligne directe.</p>';
    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/html' ? pastedHtml : ''),
      };
      sheet!.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    // Aucun <textarea> ni bouton "Déplacer librement" ni zone de texte flottante sur la feuille
    expect(sheet!.querySelector('textarea')).toBeNull();
    expect(sheet!.textContent).not.toContain('Déplacer librement');

    const editableBlock = sheet!.querySelector('[data-flow-block-id][contenteditable="true"]') as HTMLDivElement | null;
    expect(editableBlock).not.toBeNull();
    expect(editableBlock!.textContent).toContain('Le mot inutile et gras');
    expect(editableBlock!.innerHTML).toContain('font-weight: 700');
    expect(editableBlock!.innerHTML).toContain('font-style: italic');
    expect(editableBlock!.innerHTML).toContain('text-decoration: underline');

    // Cliquer dessus ne doit pas afficher de <textarea> ni de boîte "Déplacer librement"
    await act(async () => {
      editableBlock!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(sheet!.querySelector('textarea')).toBeNull();
    expect(sheet!.textContent).not.toContain('Déplacer librement');

    // Supprimer un mot ("inutile ") directement dans le bloc sur la feuille
    await act(async () => {
      editableBlock!.innerHTML = editableBlock!.innerHTML.replace('inutile ', '');
      editableBlock!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    const updatedBlock = sheet!.querySelector('[data-flow-block-id][contenteditable="true"]') as HTMLDivElement | null;
    expect(updatedBlock).not.toBeNull();
    expect(updatedBlock!.textContent).not.toContain('inutile');
    expect(updatedBlock!.textContent).toContain('Le mot et gras, italique, souligné.');
    expect(updatedBlock!.innerHTML).toContain('font-weight: 700');
    expect(updatedBlock!.innerHTML).toContain('font-style: italic');
    expect(updatedBlock!.innerHTML).toContain('text-decoration: underline');

    // Double-cliquer sur la feuille ne doit pas créer de zone de texte flottante (<textarea> / Texte libre)
    await act(async () => {
      sheet!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await flush();
    expect(sheet!.querySelector('textarea')).toBeNull();
    expect(container.textContent).not.toContain('Texte libre');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('automatically adapts template elements and reflows text pages when changing page format', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setSelectValue = (el: HTMLSelectElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    // 1) Livre modèle avec éléments positionnés (Modèle 1) : A4 -> POCHE
    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    const sheetBefore = container.querySelector('.bs-page-sheet') as HTMLElement | null;
    expect(sheetBefore).not.toBeNull();
    await act(async () => {
      sheetBefore!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });

    const inspectorFormatSelect = container.querySelector(
      'select[aria-label="Format de la page active"]'
    ) as HTMLSelectElement | null;
    expect(inspectorFormatSelect).not.toBeNull();

    await act(async () => {
      setSelectValue(inspectorFormatSelect!, 'POCHE');
    });
    await flush();

    const sheetPoche = container.querySelector('.bs-page-sheet') as HTMLElement | null;
    expect(sheetPoche).not.toBeNull();
    const sheetW = Number.parseFloat(sheetPoche!.style.width || '0');
    const sheetH = Number.parseFloat(sheetPoche!.style.height || '0');
    expect(sheetW).toBeCloseTo((110 * 96) / 25.4, 1);
    expect(sheetH).toBeCloseTo((178 * 96) / 25.4, 1);

    // Tous les éléments du modèle doivent rester à l'intérieur de la feuille Poche (sans débordement)
    const positionedNodes = Array.from(sheetPoche!.querySelectorAll<HTMLElement>('div.absolute')).filter(
      (n) => n.style.left && n.style.top && n.style.width && n.style.height
    );
    expect(positionedNodes.length).toBeGreaterThan(5);
    for (const node of positionedNodes) {
      const left = Number.parseFloat(node.style.left);
      const top = Number.parseFloat(node.style.top);
      const width = Number.parseFloat(node.style.width);
      const height = Number.parseFloat(node.style.height);
      expect(left + width).toBeLessThanOrEqual(sheetW + 1.5);
      expect(top + height).toBeLessThanOrEqual(sheetH + 1.5);
    }

    // 2) Livre en flux continu (roman collé) : A4 -> POCHE augmente le nombre de pages, A3 le réduit
    const pasteBtn = container.querySelector(
      'button[aria-label="Coller un texte dans le livre"]'
    ) as HTMLButtonElement | null;
    expect(pasteBtn).not.toBeNull();
    await act(async () => {
      pasteBtn!.click();
    });
    await flush();

    const pastePage = container.querySelector('[data-paste-book-page="true"]')!;
    const textbox = pastePage.querySelector('[role="textbox"]') as HTMLDivElement;
    const longHtml = Array.from(
      { length: 40 },
      (_, i) =>
        `<p>Paragraphe ${i + 1} d'un chapitre romanesque long permettant de vérifier le réagencement automatique sur plusieurs formats de pages.</p>`
    ).join('');

    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/html' ? longHtml : ''),
      };
      textbox.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    const applyBtn = Array.from(pastePage.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Mettre dans le livre')
    )!;
    await act(async () => {
      applyBtn.click();
    });
    await flush();

    const selectAfterPaste = container.querySelector(
      'select[aria-label="Format de la page active"]'
    ) as HTMLSelectElement | null;
    // Ouvrir les propriétés page active si besoin
    if (!selectAfterPaste) {
      const s0 = container.querySelector('.bs-page-sheet') as HTMLElement | null;
      await act(async () => {
        s0?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      });
      await flush();
    }

    const fmtSelect = container.querySelector(
      'select[aria-label="Format de la page active"]'
    ) as HTMLSelectElement | null;
    expect(fmtSelect).not.toBeNull();

    await act(async () => {
      setSelectValue(fmtSelect!, 'A4');
    });
    await flush();
    const a4Pages = container.querySelectorAll('.bs-page-sheet').length;

    await act(async () => {
      setSelectValue(fmtSelect!, 'POCHE');
    });
    await flush();
    const pochePages = container.querySelectorAll('.bs-page-sheet').length;
    expect(pochePages).toBeGreaterThan(a4Pages);

    await act(async () => {
      setSelectValue(fmtSelect!, 'A3');
    });
    await flush();
    const a3Pages = container.querySelectorAll('.bs-page-sheet').length;
    expect(a3Pages).toBeLessThan(pochePages);

    // 3) Vérifier que l'onglet Chapitres affiche le vrai numéro de page après ajout d'un chapitre
    const navModeBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Navigation'
    );
    await act(async () => {
      navModeBtn?.click();
    });
    const chapTabBtn = container.querySelector('button[title="Chapitres"]') as HTMLButtonElement | null;
    expect(chapTabBtn).not.toBeNull();
    await act(async () => {
      chapTabBtn!.click();
    });
    const addChapBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Ajouter')
    );
    expect(addChapBtn).toBeDefined();
    await act(async () => {
      addChapBtn!.click();
    });
    const chapInput = container.querySelector('aside form input[placeholder="Titre du chapitre…"]') as HTMLInputElement | null;
    expect(chapInput).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(chapInput, 'AVANT QUE LE SILENCE');
      chapInput!.dispatchEvent(new Event('input', { bubbles: true }));
      chapInput!.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const createChapBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside form button')).find(
      (b) => b.textContent?.trim() === 'Créer'
    );
    await act(async () => {
      createChapBtn!.click();
    });
    await flush();

    const sidebarText = container.querySelector('aside')?.textContent ?? '';
    expect(sidebarText).toContain('AVANT QUE LE SILENCE');
    const totalRenderedPages = container.querySelectorAll('.bs-page-sheet').length;
    expect(sidebarText).toContain(`p. ${totalRenderedPages}`);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('organizes didactic blocks by family and lets the user pick among 6 models per block without cluttering the sidebar', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setSelectVal = (el: HTMLSelectElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    const prefsBtn = container.querySelector<HTMLButtonElement>('button[title="Paramètres et préférences"]');
    expect(prefsBtn).not.toBeNull();
    await act(async () => {
      prefsBtn!.click();
    });
    await flush();
    const categorySelect = container.querySelector(
      'select[aria-label="Type d\'ouvrage et interface"]'
    ) as HTMLSelectElement | null;
    expect(categorySelect).not.toBeNull();
    await act(async () => {
      setSelectVal(categorySelect!, 'manuels-pedagogiques');
    });
    await flush();
    const closePrefsBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Fermer la fenêtre"]');
    await act(async () => {
      closePrefsBtn!.click();
    });
    await flush();

    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    expect(insertionTab).toBeDefined();
    await act(async () => {
      insertionTab!.click();
    });
    await flush();

    const asideText = container.querySelector('aside')?.textContent ?? '';
    expect(asideText).toContain('Blocs didactiques');
    expect(asideText).toContain('Objectifs & Plan');
    expect(asideText).toContain('Savoirs & Cours');
    expect(asideText).toContain('Théorème / Propriété');
    expect(asideText).toContain('QCM / Quiz rapide');

    // Cliquer sur "Théorème / Propriété" pour ouvrir ses 10 modèles
    const theoremBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Théorème / Propriété')
    );
    expect(theoremBtn).toBeDefined();
    await act(async () => {
      theoremBtn!.click();
    });
    await flush();

    const dialog = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]');
    expect(dialog).not.toBeNull();
    const borderOptIn = dialog!.querySelector('input[type="checkbox"][aria-label="Ajouter un contour"]') as HTMLInputElement | null;
    expect(borderOptIn).not.toBeNull();
    expect(borderOptIn!.checked).toBe(false);
    const insertModelButtons = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button')).filter((b) =>
      b.textContent?.includes('Insérer ce modèle')
    );
    expect(insertModelButtons.length).toBe(10);

    // Insérer le 2e modèle ("Bandeau théorème") — sans contour par défaut
    await act(async () => {
      insertModelButtons[1].click();
    });
    await flush();

    // La modale se ferme et le bloc apparaît sur la feuille sans contour par défaut
    expect(
      container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]')
    ).toBeNull();
    expect(container.querySelector('.bs-page-sheet')?.textContent).toContain('Théorème fondamental');

    // Aucune barre flottante "+Contour" ne doit encombrer la feuille : l'option vit dans le menu clic droit
    const sheet = container.querySelector('.bs-page-sheet') as HTMLElement;
    expect(
      Array.from(sheet.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === '+Contour')
    ).toBeUndefined();

    const theoremCanvasEl = Array.from(sheet.querySelectorAll<HTMLElement>('[data-bs-canvas-element="true"]')).find((el) =>
      el.textContent?.includes('Théorème fondamental')
    );
    expect(theoremCanvasEl).toBeDefined();
    await act(async () => {
      theoremCanvasEl!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 180, clientY: 160 }));
    });
    await flush();

    const ctxMenuBefore = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
    expect(ctxMenuBefore).not.toBeNull();
    const contourBtnBefore = Array.from(ctxMenuBefore!.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')).find(
      (b) => b.textContent?.includes('+Contour')
    );
    expect(contourBtnBefore).toBeDefined();
    await act(async () => {
      contourBtnBefore!.click();
    });
    await flush();

    await act(async () => {
      theoremCanvasEl!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 180, clientY: 160 }));
    });
    await flush();
    const ctxMenuAfter = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
    expect(ctxMenuAfter).not.toBeNull();
    const contourBtnAfter = Array.from(ctxMenuAfter!.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')).find(
      (b) => b.textContent?.includes('Sans contour')
    );
    expect(contourBtnAfter).toBeDefined();
    await act(async () => {
      ctxMenuAfter!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    await flush();

    // Vérifier qu'il n'y a aucun doublon de badge ("THÉORÈME") à côté du titre
    expect(sheet.textContent).toContain('Théorème fondamental');
    expect(sheet.textContent).not.toContain('THÉORÈME');

    // Vérifier que le bloc didactique sur la feuille s'édite directement sans formulaire (<input>, <textarea>, ni bouton Terminer)
    const calloutContentNode = Array.from(sheet.querySelectorAll<HTMLElement>('*')).find((el) =>
      el.textContent?.includes('Théorème fondamental')
    );
    expect(calloutContentNode).toBeDefined();
    await act(async () => {
      calloutContentNode!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await flush();

    expect(sheet.querySelector('textarea')).toBeNull();
    expect(sheet.querySelector('input')).toBeNull();
    expect(sheet.textContent).not.toContain('Terminer');

    const titleEditable = sheet.querySelector('[aria-label="Titre de l’encadré"][contenteditable="true"]') as HTMLElement | null;
    const bodyEditable = sheet.querySelector('[aria-label="Contenu de l’encadré"][contenteditable="true"]') as HTMLElement | null;
    expect(titleEditable).not.toBeNull();
    expect(bodyEditable).not.toBeNull();

    // Modifier directement le titre et le corps sans formulaire
    await act(async () => {
      titleEditable!.textContent = 'Mon titre libre';
      titleEditable!.dispatchEvent(new Event('input', { bubbles: true }));
      bodyEditable!.innerHTML = 'Texte <b>libre</b> direct sans formulaire.';
      bodyEditable!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    expect(sheet.textContent).toContain('Mon titre libre');
    expect(sheet.textContent).toContain('Texte libre direct sans formulaire.');

    // Tester aussi un bloc "Attention" modèle pastille (badge) : une seule occurrence dans la pastille encadrée, modifiable directement
    const attentionBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Attention')
    );
    if (attentionBtn) {
      await act(async () => {
        attentionBtn.click();
      });
      await flush();
      const attDialog = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]')!;
      const attModels = Array.from(attDialog.querySelectorAll<HTMLButtonElement>('button')).filter((b) =>
        b.textContent?.includes('Insérer ce modèle')
      );
      // Le 2e modèle de "Attention" utilise stylePreset: 'badge' ("Point de vigilance")
      await act(async () => {
        attModels[1].click();
      });
      await flush();
      expect(sheet.textContent).toContain('Point de vigilance');
      expect(sheet.textContent).not.toContain('ATTENTION');
      const pillTitle = Array.from(sheet.querySelectorAll<HTMLElement>('[data-callout-part="title"]')).find((el) =>
        el.textContent?.includes('Point de vigilance')
      );
      expect(pillTitle).toBeDefined();
      await act(async () => {
        pillTitle!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      });
      await flush();
      const editablePillTitle = sheet.querySelector('[aria-label="Titre de l’encadré"][contenteditable="true"]') as HTMLElement | null;
      expect(editablePillTitle).not.toBeNull();
      await act(async () => {
        editablePillTitle!.textContent = 'Mon rappel perso';
        editablePillTitle!.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await flush();
      expect(sheet.textContent).toContain('Mon rappel perso');
      expect(sheet.textContent).not.toContain('Point de vigilance');
    }

    // Insérer une Zone de texte : sans contour par défaut, aucun texte boilerplate ni <textarea>
    const freeTextBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Zone de texte')
    );
    expect(freeTextBtn).toBeDefined();
    await act(async () => {
      freeTextBtn!.click();
    });
    await flush();
    expect(sheet.textContent).not.toContain('Double-cliquez pour modifier ce texte.');
    expect(sheet.querySelector('textarea')).toBeNull();
    expect(sheet.querySelector('input')).toBeNull();
    expect(sheet.querySelector('[aria-label="Contenu texte libre"][contenteditable="true"]')).not.toBeNull();
    expect(
      Array.from(sheet.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === '+Contour')
    ).toBeUndefined();
    const allCanvasEls = sheet.querySelectorAll<HTMLElement>('[data-bs-canvas-element="true"]');
    const freeTextCanvasEl = allCanvasEls[allCanvasEls.length - 1];
    await act(async () => {
      freeTextCanvasEl.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 150, clientY: 150 }));
    });
    await flush();
    const freeTextCtxMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
    expect(freeTextCtxMenu?.textContent).toContain('+Contour');
    await act(async () => {
      freeTextCtxMenu!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    await flush();

    // Insertion rapide d'Activité / Atelier : vide, libre, éditable immédiatement sans formulaire ni texte imposé
    const quickActiviteBtn = container.querySelector<HTMLButtonElement>('aside button[aria-label="Insertion rapide Activité / Atelier"]');
    if (quickActiviteBtn) {
      await act(async () => {
        quickActiviteBtn.click();
      });
      await flush();
      expect(sheet.querySelector('textarea')).toBeNull();
      expect(sheet.querySelector('input')).toBeNull();
      expect(sheet.textContent).not.toContain('Terminer');
      expect(sheet.textContent).not.toContain('En binôme (20 min)');
      expect(sheet.querySelector('[aria-label="Contenu de l’encadré"][contenteditable="true"]')).not.toBeNull();
    }

    // Tester aussi un bloc didactique ancré dans le flux : aucun <input> ni <textarea> lors du clic
    const inlineCheckbox = Array.from(container.querySelectorAll<HTMLLabelElement>('aside label')).find((l) =>
      l.textContent?.includes('Ancrer dans le flux texte')
    )?.querySelector('input[type="checkbox"]') as HTMLInputElement | undefined;
    expect(inlineCheckbox).toBeDefined();
    await act(async () => {
      inlineCheckbox!.click();
    });
    await flush();

    const defBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Définition')
    );
    expect(defBtn).toBeDefined();
    await act(async () => {
      defBtn!.click();
    });
    await flush();
    const gallery2 = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]')!;
    const insertModel2 = Array.from(gallery2.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Insérer ce modèle')
    )!;
    await act(async () => {
      insertModel2.click();
    });
    await flush();

    const updatedSheets = Array.from(container.querySelectorAll<HTMLElement>('.bs-page-sheet'));
    const allSheetText = updatedSheets.map((s) => s.textContent ?? '').join(' ');
    expect(allSheetText).toContain('Terme clé : énoncé précis');
    for (const s of updatedSheets) {
      expect(s.querySelector('textarea')).toBeNull();
      expect(s.querySelector('input')).toBeNull();
    }
    const flowBodyEditable = updatedSheets
      .flatMap((s) => Array.from(s.querySelectorAll<HTMLElement>('[aria-label="Contenu de l’encadré"][contenteditable="true"]')))
      .find((el) => el.textContent?.includes('Terme clé'));
    expect(flowBodyEditable).toBeDefined();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('searches across the 500 book types via "Vous voulez écrire quoi ?" and prompts for file name and info after picking a mode', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    // Vérifier qu'il n'y a qu'un seul bouton d'import sur l'accueil
    const importButtonsOnDashboard = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).filter((b) =>
      b.textContent?.includes('Importer')
    );
    expect(importButtonsOnDashboard.length).toBe(1);
    expect(importButtonsOnDashboard[0].textContent).toContain('Importer fichier');

    const newProjBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Nouveau projet')
    );
    expect(newProjBtn).toBeDefined();
    await act(async () => {
      newProjBtn!.click();
    });
    await flush();

    // L'ancienne interface "Modèles préconçus" et les nombres "500" / "800" ne doivent pas apparaître dans la fenêtre
    expect(container.textContent).not.toContain('Modèles préconçus');
    expect(container.textContent).toContain('Vous voulez écrire quoi ?');
    expect(container.textContent).not.toContain('Voir les 500 types');
    const modalRoot = container.querySelector('.fixed.inset-0');
    expect(modalRoot?.textContent).not.toContain('500');
    expect(modalRoot?.textContent).not.toContain('800');
    // Avant de choisir un mode, on ne demande pas encore le nom du fichier
    expect(container.querySelector('input[aria-label="Nom du fichier / Titre du livre"]')).toBeNull();

    const searchInput = container.querySelector(
      'input[aria-label="Vous voulez écrire quoi ?"]'
    ) as HTMLInputElement | null;
    expect(searchInput).not.toBeNull();

    const setInputVal = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    // Vérifier qu'un type issu des 300 ajouts (501-800) est bien recherchable
    await act(async () => {
      setInputVal(searchInput!, 'agroecologie');
    });
    await flush();
    expect(
      Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.trim() === "Livre d'agroécologie"
      )
    ).toBeDefined();

    await act(async () => {
      setInputVal(searchInput!, 'policier');
    });
    await flush();

    const romanPolicierBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.trim() === 'Roman policier'
    );
    expect(romanPolicierBtn).toBeDefined();

    await act(async () => {
      romanPolicierBtn!.click();
    });
    await flush();

    // Une fois le mode choisi, on demande le nom du fichier et les infos
    const titleInput = container.querySelector(
      'input[aria-label="Nom du fichier / Titre du livre"]'
    ) as HTMLInputElement | null;
    const authorInput = container.querySelector('input[aria-label="Auteur"]') as HTMLInputElement | null;
    expect(titleInput).not.toBeNull();
    expect(authorInput).not.toBeNull();

    await act(async () => {
      setInputVal(titleInput!, 'Enquête à Dakar');
      setInputVal(authorInput!, 'Moussa Diop');
    });

    const createBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Créer le projet')
    );
    expect(createBtn).toBeDefined();
    await act(async () => {
      createBtn!.click();
    });
    await flush();

    expect(container.querySelector('.bs-edit-shell')).not.toBeNull();
    expect(container.textContent).toContain('Enquête à Dakar');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('supports full keyboard interactions across Dashboard, NewProjectModal, and Editor', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setInputVal = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    // 1) Accueil : '/' focalise la recherche, Escape la floute, 'n' ouvre Nouveau projet
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    });
    expect(document.activeElement?.tagName).toBe('INPUT');
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
    });
    await flush();
    expect(container.textContent).toContain('Vous voulez écrire quoi ?');

    // Escape ferme la modale Nouveau projet
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await flush();
    expect(container.textContent).not.toContain('Vous voulez écrire quoi ?');

    // Réouvrir avec 'n', filtrer, naviguer avec Entrée puis soumettre avec Ctrl+Enter
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
    });
    await flush();
    const modalSearch = container.querySelector('input[aria-label="Vous voulez écrire quoi ?"]') as HTMLInputElement;
    expect(modalSearch).not.toBeNull();
    await act(async () => {
      setInputVal(modalSearch, 'policier');
    });
    await flush();
    await act(async () => {
      modalSearch.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await flush();

    const titleInput = container.querySelector('input[aria-label="Nom du fichier / Titre du livre"]') as HTMLInputElement;
    expect(titleInput).not.toBeNull();
    await act(async () => {
      setInputVal(titleInput, 'Clavier Complet');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    });
    await flush();
    expect(container.querySelector('.bs-edit-shell')).not.toBeNull();
    expect(container.textContent).toContain('Clavier Complet');

    // 2) Feuille vierge : Entrée sur la feuille crée un paragraphe, Tab l'indente sans perdre le focus
    const sheet = container.querySelector('.bs-page-sheet') as HTMLDivElement;
    expect(sheet).not.toBeNull();
    await act(async () => {
      sheet.focus();
      sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await flush();

    const editableBlock = sheet.querySelector('[data-flow-block-id][contenteditable="true"]') as HTMLDivElement | null;
    expect(editableBlock).not.toBeNull();
    await act(async () => {
      editableBlock!.innerHTML = 'Paragraphe clavier';
      editableBlock!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    const wrapperBeforeTab = editableBlock!.parentElement as HTMLElement;
    const indentBefore = Number.parseFloat(wrapperBeforeTab.style.paddingLeft || '0');
    await act(async () => {
      editableBlock!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    });
    await flush();
    const indentAfter = Number.parseFloat(
      (sheet.querySelector('[data-flow-block-id][contenteditable="true"]')?.parentElement as HTMLElement)?.style
        .paddingLeft || '0'
    );
    expect(indentAfter).toBeGreaterThan(indentBefore);

    // 3) Ctrl+Entrée insère un saut de page (2 pages), PageDown/PageUp naviguent entre les pages
    await act(async () => {
      sheet.focus();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    });
    await flush();
    expect(container.querySelectorAll('.bs-page-sheet').length).toBeGreaterThanOrEqual(2);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
    });
    await flush();
    expect(container.textContent).toContain('Page 2 /');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
    });
    await flush();
    expect(container.textContent).toContain('Page 1 /');

    // 4) Insérer une icône, Ctrl+A la sélectionne, Flèche droite la déplace, F5 lance la présentation, Escape ferme
    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    await act(async () => {
      insertionTab!.click();
    });
    const iconSearch = container.querySelector('input[aria-label="Rechercher une icône"]') as HTMLInputElement;
    await act(async () => {
      setInputVal(iconSearch, 'crayon');
    });
    const pencilBtn = container.querySelector('button[aria-label="Insérer l\'icône Pencil"]') as HTMLButtonElement;
    await act(async () => {
      pencilBtn.click();
    });
    await flush();

    await act(async () => {
      sheet.focus();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true }));
    });
    const iconElNode = sheet.querySelector('svg.lucide-pencil')?.closest('div[tabindex="0"]') as HTMLElement | null;
    expect(iconElNode).not.toBeNull();
    const leftBefore = Number.parseFloat(iconElNode!.style.left || '0');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }));
    });
    await flush();
    const leftAfter = Number.parseFloat(iconElNode!.style.left || '0');
    expect(leftAfter).toBeGreaterThan(leftBefore);

    // F5 -> Mode Présentation, Escape -> ferme Présentation
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F5', bubbles: true }));
    });
    await flush();
    expect(container.textContent).toContain('Mode Présentation');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await flush();
    expect(container.textContent).not.toContain('Mode Présentation');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('imports TXT, HTML, CSV, and compressed PDF files and opens them directly in the editor', async () => {
    // 1) Test unitaire importFileToDocument sur HTML imbriqué et CSV
    const htmlFile = new File(
      ['<div><h1>Chapitre HTML</h1><p>Paragraphe structuré importé.</p><ul><li>Élément 1</li></ul></div>'],
      'mon_essai.html',
      { type: 'text/html' }
    );
    const htmlRes = await importFileToDocument(htmlFile);
    expect(htmlRes.document.title).toBe('mon_essai');
    expect(htmlRes.document.flow.some((b) => b.type === 'heading' && b.runs[0]?.text === 'Chapitre HTML')).toBe(true);
    expect(htmlRes.document.flow.some((b) => b.type === 'paragraph' && b.runs[0]?.text.includes('Paragraphe structuré'))).toBe(true);

    const csvFile = new File(['Nom,Score\nAmina,18\nMoussa,19'], 'notes.csv', { type: 'text/csv' });
    const csvRes = await importFileToDocument(csvFile);
    expect(csvRes.importedStats.tables).toBe(1);

    // 2) Test UI complet : importer un fichier TXT depuis l'accueil -> s'ouvre immédiatement dans l'éditeur
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const fileInput = container.querySelector('input[type="file"][aria-label="Importer un fichier"]') as HTMLInputElement | null;
    expect(fileInput).not.toBeNull();
    expect(fileInput!.className).toContain('sr-only');

    const txtFile = new File(['# Chapitre Un\n\nTexte importé directement dans le studio.'], 'Mon_Roman_Importe.md', {
      type: 'text/markdown',
    });

    await act(async () => {
      Object.defineProperty(fileInput!, 'files', {
        configurable: true,
        value: [txtFile],
      });
      fileInput!.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();

    expect(container.querySelector('.bs-edit-shell')).not.toBeNull();
    expect(container.textContent).toContain('Mon_Roman_Importe');
    expect(container.textContent).toContain('Texte importé directement dans le studio.');

    // Revenir à l'accueil puis tester l'import d'un vrai PDF compressé (FlateDecode) via le bouton de Nouveau projet
    const backBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.title?.includes('Retour') || b.getAttribute('aria-label')?.includes('Accueil') || b.textContent?.includes('Accueil')
    );
    if (backBtn) {
      await act(async () => {
        backBtn.click();
      });
      await flush();
    }

    // Générer un vrai PDF multi-pages avec stream FlateDecode via pdf-lib
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const page1 = pdfDoc.addPage([400, 600]);
    page1.drawText('Chapitre 1 : Ouverture PDF', { x: 40, y: 520, size: 16, font });
    page1.drawText('Contenu extrait du flux compresse.', { x: 40, y: 480, size: 12, font });
    const pdfBytes = await pdfDoc.save();
    const pdfFile = new File([new Uint8Array(pdfBytes)], 'Livre_Compresse.pdf', { type: 'application/pdf' });

    // Ouvrir Nouveau projet -> cliquer sur Importer fichier -> déclenche le sélecteur et ferme la modale
    if (container.querySelector('.bs-home-canvas')) {
      const newProjBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Nouveau projet')
      );
      await act(async () => {
        newProjBtn!.click();
      });
      await flush();

      const modalImportBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('.fixed.inset-0 button')).find((b) =>
        b.textContent?.includes('Importer fichier')
      );
      expect(modalImportBtn).toBeDefined();
      let inputClicked = false;
      const dashFileInput = container.querySelector('input[type="file"][aria-label="Importer un fichier"]') as HTMLInputElement;
      const origClick = dashFileInput.click.bind(dashFileInput);
      dashFileInput.click = () => {
        inputClicked = true;
        origClick();
      };

      await act(async () => {
        modalImportBtn!.click();
      });
      await flush();
      expect(inputClicked).toBe(true);

      await act(async () => {
        Object.defineProperty(dashFileInput, 'files', {
          configurable: true,
          value: [pdfFile],
        });
        dashFileInput.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await flush();

      expect(container.querySelector('.bs-edit-shell')).not.toBeNull();
      expect(container.textContent).toContain('Livre_Compresse');
    } else {
      const pdfRes = await importFileToDocument(pdfFile);
      expect(pdfRes.document.title).toBe('Livre_Compresse');
      expect(pdfRes.document.importedPdf?.pageCount).toBe(1);
    }

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('opens Universal Library (1000 models), pre-customizes a model, builds a custom block in Editorial Workshop, and inspects 6 tabs + theme scopes', async () => {
    window.localStorage.clear();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setInputVal = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    // 1) Vérifier l'onglet Conception : 20 thèmes + sélecteur de portée (Livre/Chapitre/Page/Composant)
    const conceptionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Conception'
    );
    expect(conceptionTab).toBeDefined();
    await act(async () => {
      conceptionTab!.click();
    });
    await flush();
    const scopeGroup = container.querySelector('[aria-label="Portée d\'application du thème"]');
    expect(scopeGroup).not.toBeNull();
    expect(scopeGroup!.textContent).toContain('Livre');
    expect(scopeGroup!.textContent).toContain('Chapitre');
    expect(scopeGroup!.textContent).toContain('Page');
    expect(scopeGroup!.textContent).toContain('Composant');

    // 2) Ouvrir la Bibliothèque universelle depuis Insertion
    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    await act(async () => {
      insertionTab!.click();
    });
    await flush();

    const libBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Bibliothèque universelle')
    );
    expect(libBtn).toBeDefined();
    await act(async () => {
      libBtn!.click();
    });
    await flush();

    // Vérifier qu'aucun bouton Atelier de création éditoriale n'est présent dehors
    expect(container.querySelector('aside')?.textContent).not.toContain('Atelier de création éditoriale');

    const gallery = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]');
    expect(gallery).not.toBeNull();
    expect(gallery!.className).toContain('fixed inset-0');
    expect(gallery!.textContent).toContain('Dehors :');
    expect(gallery!.textContent).not.toContain('Créer un bloc personnalisé');
    expect(gallery!.textContent).not.toContain('100 composants');
    expect(gallery!.textContent).not.toContain('1 000 modèles');
    expect(gallery!.textContent).not.toContain('10 mod.');

    // Cliquer sur un des 10 emplacements affichés dehors pour ouvrir son édition en ligne
    const firstExternalSlot = gallery!.querySelector<HTMLButtonElement>('button[aria-label^="Emplacement externe "]');
    expect(firstExternalSlot).not.toBeNull();
    await act(async () => {
      firstExternalSlot!.click();
    });
    await flush();

    const slotLabelInput = gallery!.querySelector('input[aria-label="Nom affiché dehors"]') as HTMLInputElement | null;
    expect(slotLabelInput).not.toBeNull();
    await act(async () => {
      setInputVal(slotLabelInput!, 'Cap Programme Perso');
    });
    await flush();

    // Revenir à l'éditeur puis vérifier le raccourci personnalisé dehors, avant de rouvrir la page Concept
    const backBtn = Array.from(gallery!.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Retour à l’éditeur')
    );
    expect(backBtn).toBeDefined();
    await act(async () => {
      backBtn!.click();
    });
    await flush();

    expect(container.querySelector('aside')?.textContent).toContain('Cap Programme Perso');
    expect(container.querySelector('aside')?.textContent).not.toContain('1 000 modèles');

    const reopenLibBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Bibliothèque universelle')
    );
    expect(reopenLibBtn).toBeDefined();
    await act(async () => {
      reopenLibBtn!.click();
    });
    await flush();

    const galleryReopened = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]')!;
    expect(galleryReopened.textContent).not.toContain('Créer un bloc personnalisé');

    // Vérifier que les filtres dépliables et la recherche restent fonctionnels et qu'il n'y a pas de double numérotation sur Exemple résolu
    const searchInput = galleryReopened.querySelector<HTMLInputElement>('input[aria-label="Rechercher un bloc didactique"]');
    expect(searchInput).not.toBeNull();
    await act(async () => {
      setInputVal(searchInput!, 'Exemple résolu');
    });
    await flush();
    const exResoluBtn = Array.from(galleryReopened.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Exemple résolu')
    );
    if (exResoluBtn) {
      await act(async () => {
        exResoluBtn.click();
      });
      await flush();
      expect(galleryReopened.textContent).toContain('Données :');
      expect(galleryReopened.textContent).not.toContain('1. Données :');
      expect(galleryReopened.textContent).not.toContain('2. Résolution :');
    }

    // Pré-personnaliser et enregistrer comme nouveau modèle sans écraser les modèles officiels
    const customizeBtn = galleryReopened.querySelector<HTMLButtonElement>('button[aria-label^="Personnaliser "]');
    expect(customizeBtn).not.toBeNull();
    await act(async () => {
      customizeBtn!.click();
    });
    await flush();
    expect(galleryReopened.textContent).toContain('Personnaliser avant insertion');

    const saveAsModelBtn = Array.from(galleryReopened.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Enregistrer comme nouveau modèle')
    );
    expect(saveAsModelBtn).toBeDefined();
    await act(async () => {
      saveAsModelBtn!.click();
    });
    await flush();

    // Vérifier Prévisualiser
    const previewBtn = galleryReopened.querySelector<HTMLButtonElement>('button[aria-label^="Prévisualiser "]');
    expect(previewBtn).not.toBeNull();
    await act(async () => {
      previewBtn!.click();
    });
    await flush();
    const previewDialog = container.querySelector('[role="dialog"][aria-label^="Aperçu détaillé :"]');
    expect(previewDialog).not.toBeNull();

    const closePreviewBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Fermer l’aperçu"]');
    expect(closePreviewBtn).not.toBeNull();
    await act(async () => {
      closePreviewBtn!.click();
    });
    await flush();

    // Insérer directement un modèle sur la page puis vérifier l'inspecteur 6 onglets
    const insertModelBtn = Array.from(galleryReopened.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Insérer ce modèle')
    );
    expect(insertModelBtn).toBeDefined();
    await act(async () => {
      insertModelBtn!.click();
    });
    await flush();

    // L'inspecteur éditorial 6 onglets doit être visible sur le bloc inséré et sélectionné
    const inspectorTabs = container.querySelector('[role="tablist"][aria-label="Onglets de l’inspecteur éditorial"]');
    expect(inspectorTabs).not.toBeNull();
    expect(inspectorTabs!.textContent).toContain('Contenu');
    expect(inspectorTabs!.textContent).toContain('Apparence');
    expect(inspectorTabs!.textContent).toContain('Typo');
    expect(inspectorTabs!.textContent).toContain('Dispos.');
    expect(inspectorTabs!.textContent).toContain('Struct.');
    expect(inspectorTabs!.textContent).toContain('Comport.');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('allows editing, adding, and removing Vrai ou faux affirmations directly on the sheet and in the Right Inspector', async () => {
    window.localStorage.clear();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setInputVal = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    // Aller dans Insertion -> Bibliothèque universelle -> rechercher "Vrai ou faux"
    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    await act(async () => {
      insertionTab!.click();
    });
    await flush();

    const libBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Bibliothèque universelle')
    );
    expect(libBtn).toBeDefined();
    await act(async () => {
      libBtn!.click();
    });
    await flush();

    const gallery = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]')!;
    const searchInput = gallery.querySelector<HTMLInputElement>('input[aria-label="Rechercher un bloc didactique"]')!;
    await act(async () => {
      setInputVal(searchInput, 'Vrai ou faux');
    });
    await flush();

    const vraiFauxBtn = Array.from(gallery.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Vrai ou faux')
    );
    expect(vraiFauxBtn).toBeDefined();
    await act(async () => {
      vraiFauxBtn!.click();
    });
    await flush();

    const insertBtn = Array.from(gallery.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Insérer ce modèle')
    );
    expect(insertBtn).toBeDefined();
    await act(async () => {
      insertBtn!.click();
    });
    await flush();

    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    expect(sheet.textContent).toContain('Vrai ou Faux ? Justifiez');
    expect(sheet.textContent).toContain('Affirmation A');
    expect(sheet.textContent).toContain('Affirmation B');
    expect(sheet.textContent).toContain('Affirmation C');

    // Aucun <input>, <textarea>, ni "Terminer" dans la feuille
    expect(sheet.querySelector('input')).toBeNull();
    expect(sheet.querySelector('textarea')).toBeNull();
    expect(sheet.textContent).not.toContain('Terminer');

    // 1) Édition directe sur la feuille de l'Affirmation A
    const affAContent = Array.from(sheet.querySelectorAll<HTMLElement>('[data-callout-part="zone"][data-zone-field="content"]')).find(
      (el) => el.textContent?.includes('Affirmation A')
    );
    expect(affAContent).toBeDefined();
    await act(async () => {
      affAContent!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await flush();

    expect(sheet.querySelector('input')).toBeNull();
    expect(sheet.querySelector('textarea')).toBeNull();
    const editableAffA = sheet.querySelector<HTMLElement>('[aria-label="Contenu Affirmation 1"][contenteditable="true"]');
    expect(editableAffA).not.toBeNull();
    await act(async () => {
      editableAffA!.textContent = 'La Terre tourne autour du Soleil. [Vrai / Faux]';
      editableAffA!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();
    expect(sheet.textContent).toContain('La Terre tourne autour du Soleil.');

    // 2) Ajouter une affirmation directement depuis le bouton sur la feuille
    const onSheetAddBtn = Array.from(sheet.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Ajouter une affirmation')
    );
    expect(onSheetAddBtn).toBeDefined();
    await act(async () => {
      onSheetAddBtn!.click();
    });
    await flush();
    expect(sheet.textContent).toContain('Affirmation D');

    // 3) Supprimer la dernière affirmation depuis le bouton × sur la feuille
    const removeBtnsOnSheet = sheet.querySelectorAll<HTMLButtonElement>('button[aria-label^="Supprimer "]');
    expect(removeBtnsOnSheet.length).toBeGreaterThanOrEqual(4);
    await act(async () => {
      removeBtnsOnSheet[removeBtnsOnSheet.length - 1].click();
    });
    await flush();
    expect(sheet.textContent).not.toContain('Affirmation D');

    // 4) Éditer, ajouter et supprimer depuis l'inspecteur de droite (onglet Contenu)
    const rightInspector = container.querySelector('[aria-label="Onglets de l’inspecteur éditorial"]')?.closest('aside');
    expect(rightInspector).toBeDefined();
    expect(rightInspector!.textContent).toContain('Affirmations (3)');

    const zoneTextarea2 = rightInspector!.querySelector<HTMLTextAreaElement>('textarea[aria-label="Contenu Affirmation 2"]');
    expect(zoneTextarea2).not.toBeNull();
    await act(async () => {
      setInputVal(zoneTextarea2!, 'Affirmation B modifiée [Vrai / Faux]');
    });
    await flush();
    expect(sheet.textContent).toContain('Affirmation B modifiée [Vrai / Faux]');

    const inspectorAddBtn = Array.from(rightInspector!.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Ajouter une affirmation')
    );
    expect(inspectorAddBtn).toBeDefined();
    await act(async () => {
      inspectorAddBtn!.click();
    });
    await flush();
    expect(rightInspector!.textContent).toContain('Affirmations (4)');
    expect(sheet.textContent).toContain('Affirmation D');

    const inspectorRemoveBtn = rightInspector!.querySelector<HTMLButtonElement>('button[aria-label="Supprimer Affirmation 4"]');
    expect(inspectorRemoveBtn).not.toBeNull();
    await act(async () => {
      inspectorRemoveBtn!.click();
    });
    await flush();
    expect(rightInspector!.textContent).toContain('Affirmations (3)');
    expect(sheet.textContent).not.toContain('Affirmation D');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('exposes 52+ flank-safe Page Design models in Insertion with bottom folio, editable top header, and creatable Studio', async () => {
    window.localStorage.clear();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setInputVal = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    // Aller dans Insertion -> Modèles Design de Page (52)
    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    expect(insertionTab).toBeDefined();
    await act(async () => {
      insertionTab!.click();
    });
    await flush();

    const aside = container.querySelector('aside')!;
    expect(aside.textContent).toContain('Modèles Design de Page');
    expect(aside.textContent).not.toContain('(100)');
    expect(aside.textContent).not.toContain('Tous (100)');

    const gallery = aside.querySelector('[aria-label="Galerie des modèles design de page"]')!;
    const presetButtons = gallery.querySelectorAll<HTMLButtonElement>('button');
    expect(presetButtons.length).toBe(100);

    // Cliquer sur un nouveau modèle (index 60) dans Insertion -> la feuille affiche le haut + le numéro de page en bas ("1")
    await act(async () => {
      presetButtons[60].click();
    });
    await flush();

    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    expect(sheet.querySelector('[aria-label="Design de page"]')).not.toBeNull();
    expect(sheet.textContent).toContain('1');

    // Modifier le texte du haut depuis le champ rapide dans Insertion
    const topInput = aside.querySelector<HTMLInputElement>('input[aria-label="Texte du haut du modèle design"]');
    expect(topInput).not.toBeNull();
    await act(async () => {
      setInputVal(topInput!, 'COURS MAGISTRAL · MODULE 3');
    });
    await flush();
    expect(sheet.textContent).toContain('COURS MAGISTRAL · MODULE 3');

    // Ouvrir le Studio / Créateur pour créer un modèle personnalisé
    const studioBtn = Array.from(aside.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Créer / Studio')
    );
    expect(studioBtn).toBeDefined();
    await act(async () => {
      studioBtn!.click();
    });
    await flush();

    const newCustomBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Nouveau modèle créable')
    );
    expect(newCustomBtn).toBeDefined();
    await act(async () => {
      newCustomBtn!.click();
    });
    await flush();

    const customNameInput = container.querySelector<HTMLInputElement>('input[aria-label="Nom du modèle personnalisé"]');
    expect(customNameInput).not.toBeNull();
    await act(async () => {
      setInputVal(customNameInput!, 'Design Perso Émeraude');
    });
    await flush();

    const saveCustomBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Enregistrer comme modèle créable')
    );
    expect(saveCustomBtn).toBeDefined();
    await act(async () => {
      saveCustomBtn!.click();
    });
    await flush();

    const applyPageBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.trim() === 'Appliquer à cette page'
    );
    expect(applyPageBtn).toBeDefined();
    await act(async () => {
      applyPageBtn!.click();
    });
    await flush();

    // Le modèle créé s'ajoute à la galerie Insertion sans afficher de compteur (101) et reste éditable par page
    expect(aside.textContent).toContain('Modèles Design de Page');
    expect(aside.textContent).not.toContain('(101)');
    expect(aside.textContent).toContain('Design Perso Émeraude');

    await act(async () => {
      setInputVal(
        aside.querySelector<HTMLInputElement>('input[aria-label="Texte du haut du modèle design"]')!,
        'PARTIE PERSONNALISÉE'
      );
    });
    await flush();
    expect(sheet.textContent).toContain('PARTIE PERSONNALISÉE');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('browses and live-previews Google Fonts from index.html in RightInspector and applies font to text and styles', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setInputVal = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    // Trouver le RightInspector (deuxième <aside>) et ouvrir l'onglet Typo depuis la vue Page active
    const asides = Array.from(container.querySelectorAll('aside'));
    const rightInspector = asides[asides.length - 1];
    expect(rightInspector).toBeDefined();

    const openTypoFromPageBtn = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Parcourir & prévisualiser les polices')
    );
    expect(openTypoFromPageBtn).toBeDefined();
    await act(async () => {
      openTypoFromPageBtn!.click();
    });
    await flush();

    const typoSection = rightInspector.querySelector('[aria-label="Sélecteur typographique Google Fonts"]');
    expect(typoSection).not.toBeNull();

    const fontList = rightInspector.querySelector('[aria-label="Liste des polices Google Fonts"]')!;
    const allFontOptions = Array.from(fontList.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(allFontOptions.length).toBeGreaterThanOrEqual(61);
    expect(fontList.textContent).toContain('EB Garamond');
    expect(fontList.textContent).toContain('Playfair Display');
    expect(fontList.textContent).toContain('JetBrains Mono');
    expect(fontList.textContent).not.toContain('Times New Roman');
    expect(allFontOptions[0].textContent).toContain('EB Garamond');

    // Épingler "JetBrains Mono" en cliquant sur l'étoile -> elle passe tout en haut de la liste sans changer la police active
    const starJetBrainsBtn = rightInspector.querySelector<HTMLButtonElement>(
      'button[aria-label="Ajouter JetBrains Mono aux favoris"]'
    );
    expect(starJetBrainsBtn).not.toBeNull();
    await act(async () => {
      starJetBrainsBtn!.click();
    });
    await flush();

    const pinnedFirstOption = Array.from(fontList.querySelectorAll<HTMLElement>('[role="option"]'))[0];
    expect(pinnedFirstOption.textContent).toContain('JetBrains Mono');
    expect(fontList.textContent).toContain('Favoris épinglés');
    expect(rightInspector.querySelector('button[aria-label="Retirer JetBrains Mono des favoris"]')).not.toBeNull();
    // Vérifier que le clic sur l'étoile n'a pas activé JetBrains Mono comme police du corps
    expect(pinnedFirstOption.getAttribute('aria-selected')).toBe('false');

    // Vérifier l'onglet Favoris
    const favTab = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      (b) => b.textContent?.trim() === 'Favoris'
    );
    expect(favTab).toBeDefined();
    await act(async () => {
      favTab!.click();
    });
    await flush();
    const favOnlyOptions = Array.from(fontList.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(favOnlyOptions.length).toBe(1);
    expect(favOnlyOptions[0].textContent).toContain('JetBrains Mono');

    // Retirer des favoris puis revenir sur Toutes
    const unstarBtn = rightInspector.querySelector<HTMLButtonElement>(
      'button[aria-label="Retirer JetBrains Mono des favoris"]'
    )!;
    await act(async () => {
      unstarBtn.click();
    });
    await flush();
    expect(fontList.querySelectorAll('[role="option"]').length).toBe(0);

    const allTab = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      (b) => b.textContent?.trim() === 'Toutes'
    )!;
    await act(async () => {
      allTab.click();
    });
    await flush();
    expect(Array.from(fontList.querySelectorAll<HTMLElement>('[role="option"]'))[0].textContent).toContain(
      'EB Garamond'
    );

    // Filtrer par catégorie Display puis rechercher "Playfair"
    const displayTab = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      (b) => b.textContent?.trim() === 'Display'
    );
    expect(displayTab).toBeDefined();
    await act(async () => {
      displayTab!.click();
    });
    await flush();

    const searchInput = rightInspector.querySelector<HTMLInputElement>(
      'input[aria-label="Rechercher une police Google Fonts"]'
    )!;
    await act(async () => {
      setInputVal(searchInput, 'Playfair');
    });
    await flush();

    const filteredOptions = Array.from(fontList.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(filteredOptions.length).toBe(1);
    expect(filteredOptions[0].textContent).toContain('Playfair Display');

    // Prévisualisation via focus/survol dans l'encart Aperçu typographique
    await act(async () => {
      filteredOptions[0].focus();
    });
    await flush();

    const specimenBox = rightInspector.querySelector<HTMLElement>('[data-testid="google-font-specimen-box"]')!;
    expect(specimenBox.style.fontFamily).toContain('Playfair Display');

    // Appliquer la police sélectionnée au corps du livre
    await act(async () => {
      filteredOptions[0].click();
    });
    await flush();
    expect(rightInspector.textContent).toContain('Playfair Display');

    // Vérifier aussi l'aperçu personnalisé (texte, gras, italique)
    const specimenInput = rightInspector.querySelector<HTMLInputElement>(
      'input[aria-label="Texte d\'aperçu typographique"]'
    )!;
    await act(async () => {
      setInputVal(specimenInput, 'Mon Titre Éditorial');
    });
    await flush();
    expect(specimenBox.textContent).toContain('Mon Titre Éditorial');

    const boldPreviewBtn = rightInspector.querySelector<HTMLButtonElement>(
      'button[aria-label="Prévisualiser en gras"]'
    )!;
    await act(async () => {
      boldPreviewBtn.click();
    });
    await flush();
    expect(specimenBox.style.fontWeight).toBe('700');

    // Vérifier aussi l'intégration dans l'onglet Propriétés lorsqu'une zone de texte est sélectionnée
    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    expect(insertionTab).toBeDefined();
    await act(async () => {
      insertionTab!.click();
    });
    await flush();

    const leftPanel = container.querySelector('aside')!;
    const addTextBtn = Array.from(leftPanel.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Zone de texte')
    );
    expect(addTextBtn).toBeDefined();
    await act(async () => {
      addTextBtn!.click();
    });
    await flush();

    const propsTab = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.title === 'Propriétés'
    );
    expect(propsTab).toBeDefined();
    await act(async () => {
      propsTab!.click();
    });
    await flush();

    const inlineToggleBtn = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Parcourir & prévisualiser Google Fonts')
    );
    expect(inlineToggleBtn).toBeDefined();
    await act(async () => {
      inlineToggleBtn!.click();
    });
    await flush();
    expect(rightInspector.querySelector('[aria-label="Liste des polices Google Fonts"]')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('supports vertical/horizontal rulers with guides, collapsible sections, master pages, font pairings, book palette, 3D presentation, print profiles, EPUB export and margin footnotes', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const setInputVal = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    // 1. Règles horizontale & verticale + création et suppression de repères
    const hRuler = container.querySelector('[data-testid="bs-ruler"]');
    const vRuler = container.querySelector('[data-testid="bs-vertical-ruler"]');
    expect(hRuler).not.toBeNull();
    expect(vRuler).not.toBeNull();

    const hClickZone = hRuler!.querySelector<HTMLElement>('[title="Cliquer sur la règle pour placer un repère vertical"]');
    const vClickZone = vRuler!.querySelector<HTMLElement>('[title="Cliquer sur la règle pour placer un repère horizontal"]');
    expect(hClickZone).not.toBeNull();
    expect(vClickZone).not.toBeNull();

    await act(async () => {
      hClickZone!.click();
    });
    await flush();
    expect(container.querySelector('[data-testid="bs-guide-x-0"]')).not.toBeNull();

    await act(async () => {
      vClickZone!.click();
    });
    await flush();
    expect(container.querySelector('[data-testid="bs-guide-y-0"]')).not.toBeNull();

    const clearGuidesBtn = hRuler!.querySelector<HTMLButtonElement>('button[aria-label="Effacer tous les repères"]');
    expect(clearGuidesBtn).not.toBeNull();
    await act(async () => {
      clearGuidesBtn!.click();
    });
    await flush();
    expect(container.querySelector('[data-testid="bs-guide-x-0"]')).toBeNull();
    expect(container.querySelector('[data-testid="bs-guide-y-0"]')).toBeNull();

    // 2. Accordéon SideSection dans SideToolPanel (ouvrir d'abord les outils via l'onglet Insertion)
    const insertionRibbonBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    expect(insertionRibbonBtn).toBeDefined();
    await act(async () => {
      insertionRibbonBtn!.click();
    });
    await flush();

    const leftAside = container.querySelector('aside')!;
    const sectionToggleBtn = Array.from(leftAside.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'))[0];
    expect(sectionToggleBtn).toBeDefined();
    expect(sectionToggleBtn.getAttribute('aria-expanded')).toBe('true');
    await act(async () => {
      sectionToggleBtn.click();
    });
    await flush();
    expect(sectionToggleBtn.getAttribute('aria-expanded')).toBe('false');
    await act(async () => {
      sectionToggleBtn.click();
    });
    await flush();
    expect(sectionToggleBtn.getAttribute('aria-expanded')).toBe('true');

    // 3. Gabarits de page (Master Pages) et réordonnancement de chapitres dans LeftSidebar
    const navModeBtn = Array.from(leftAside.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Navigation'
    );
    expect(navModeBtn).toBeDefined();
    await act(async () => {
      navModeBtn!.click();
    });
    await flush();

    const masterInput = leftAside.querySelector<HTMLInputElement>('input[aria-label="Nom du gabarit de page"]');
    expect(masterInput).not.toBeNull();
    await act(async () => {
      setInputVal(masterInput!, 'Gabarit Chapitre');
    });
    await flush();
    await act(async () => {
      masterInput!.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();
    expect(leftAside.textContent).toContain('Gabarit Chapitre');

    const chapTabBtn = leftAside.querySelector<HTMLButtonElement>('button[title="Chapitres"]');
    expect(chapTabBtn).not.toBeNull();
    await act(async () => {
      chapTabBtn!.click();
    });
    await flush();
    if (!leftAside.querySelector('button[aria-label*="Monter"]')) {
      const addChapBtn = Array.from(leftAside.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Ajouter')
      );
      expect(addChapBtn).toBeDefined();
      await act(async () => {
        addChapBtn!.click();
      });
      await flush();
      const createChapBtn = Array.from(leftAside.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === 'Créer'
      );
      expect(createChapBtn).toBeDefined();
      await act(async () => {
        createChapBtn!.click();
      });
      await flush();
    }
    expect(leftAside.querySelector('button[aria-label*="Monter"]')).not.toBeNull();
    expect(leftAside.querySelector('button[aria-label*="Descendre"]')).not.toBeNull();

    // 4. RightInspector : Duos (Titre + Corps) dans Typo et Palette du livre dans Styles
    const asides = Array.from(container.querySelectorAll('aside'));
    const rightInspector = asides[asides.length - 1];
    const typoTabBtn = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.title === 'Typo' || b.textContent?.trim() === 'Typo'
    );
    expect(typoTabBtn).toBeDefined();
    await act(async () => {
      typoTabBtn!.click();
    });
    await flush();
    expect(rightInspector.textContent).toContain('Duos (Titre + Corps)');

    const pairingBtn = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Presse & Magazine')
    );
    expect(pairingBtn).toBeDefined();
    await act(async () => {
      pairingBtn!.click();
    });
    await flush();

    const stylesTabBtn = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.title === 'Styles' || b.textContent?.trim() === 'Styles'
    );
    expect(stylesTabBtn).toBeDefined();
    await act(async () => {
      stylesTabBtn!.click();
    });
    await flush();
    expect(rightInspector.textContent).toContain('Palette du livre');

    // 5. Mode Présentation -> Livre ouvert 3D
    const presBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Mode présentation"]');
    expect(presBtn).not.toBeNull();
    await act(async () => {
      presBtn!.click();
    });
    await flush();

    const book3dBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Livre ouvert 3D')
    );
    expect(book3dBtn).toBeDefined();
    await act(async () => {
      book3dBtn!.click();
    });
    await flush();
    expect(container.querySelector('[data-testid="bs-book3d-spread"]')).not.toBeNull();

    const closePresBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Fermer la présentation"]');
    expect(closePresBtn).not.toBeNull();
    await act(async () => {
      closePresBtn!.click();
    });
    await flush();

    // 6. Modale Exportation : Gabarits d'impression (KDP) + E-book EPUB
    const exportTopBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Exporter"]');
    expect(exportTopBtn).not.toBeNull();
    await act(async () => {
      exportTopBtn!.click();
    });
    await flush();
    expect(container.textContent).toContain('Gabarits d’impression (KDP, Lulu, Imprimeur)');
    expect(container.textContent).toContain('E-book EPUB (.epub)');

    const kdpBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Amazon KDP 6 × 9 po')
    );
    expect(kdpBtn).toBeDefined();
    await act(async () => {
      kdpBtn!.click();
    });
    await flush();
    expect(container.textContent).toContain('TRADE_6X9');

    const closeModalBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Fermer la fenêtre"]');
    await act(async () => {
      closeModalBtn!.click();
    });
    await flush();

    // 7. Modale Prépresse : Superposition visuelle sur la page
    const revisionRibbonBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Révision'
    );
    expect(revisionRibbonBtn).toBeDefined();
    await act(async () => {
      revisionRibbonBtn!.click();
    });
    await flush();

    const preflightBtn = Array.from(leftAside.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Lancer le contrôle prépresse')
    );
    expect(preflightBtn).toBeDefined();
    await act(async () => {
      preflightBtn!.click();
    });
    await flush();
    expect(container.textContent).toContain('Superposition visuelle sur la page');

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Fermer la fenêtre"]')!.click();
    });
    await flush();

    // 8. Notes en bas de page / en marge via l'onglet Références
    const refsRibbonBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Références'
    );
    expect(refsRibbonBtn).toBeDefined();
    await act(async () => {
      refsRibbonBtn!.click();
    });
    await flush();

    const fnInput = leftAside.querySelector<HTMLInputElement>('input[aria-label="Texte rapide de note de bas de page"]');
    expect(fnInput).not.toBeNull();
    await act(async () => {
      setInputVal(fnInput!, 'Note éditoriale marginale');
    });
    await flush();
    await act(async () => {
      fnInput!.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();
    expect(container.querySelector('[data-testid="bs-footnotes-bottom"]')).not.toBeNull();

    const marginBtn = Array.from(leftAside.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'En marge'
    );
    expect(marginBtn).toBeDefined();
    await act(async () => {
      marginBtn!.click();
    });
    await flush();
    expect(container.querySelector('[data-testid="bs-footnotes-margin"]')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 20000);

  it('pastes cleanly inside didactic block zones without hijacking the page, prevents accidental dragging, and supports mouse + keyboard context menus', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    // Créer un document vierge puis basculer sur le profil manuel pédagogique pour insérer "Objectifs du chapitre"
    await openModelsSection(container);
    const createBlankBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Document vierge')
    );
    expect(createBlankBtn).toBeDefined();
    await act(async () => {
      createBlankBtn!.click();
    });
    await flush();

    // Basculer sur le profil manuel pédagogique pour insérer "Objectifs du chapitre"
    const setSelectVal = (el: HTMLSelectElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const prefsBtn = container.querySelector<HTMLButtonElement>('button[title="Paramètres et préférences"]')!;
    await act(async () => {
      prefsBtn.click();
    });
    await flush();
    const categorySelect = container.querySelector<HTMLSelectElement>('select[aria-label="Type d\'ouvrage et interface"]')!;
    await act(async () => {
      setSelectVal(categorySelect, 'manuels-pedagogiques');
    });
    await flush();
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Fermer la fenêtre"]')!.click();
    });
    await flush();

    // Ouvrir Insertion -> Objectifs du chapitre
    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    expect(insertionTab).toBeDefined();
    await act(async () => {
      insertionTab!.click();
    });
    await flush();

    const objectivesBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Objectifs')
    );
    expect(objectivesBtn).toBeDefined();
    await act(async () => {
      objectivesBtn!.click();
    });
    await flush();

    const dialog = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]');
    expect(dialog).not.toBeNull();
    const insertModelBtn = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Insérer ce modèle')
    );
    expect(insertModelBtn).toBeDefined();
    await act(async () => {
      insertModelBtn!.click();
    });
    await flush();

    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    const canvasNode = sheet.querySelector<HTMLElement>('[data-bs-canvas-element="true"]');
    expect(canvasNode).not.toBeNull();
    const initialLeft = canvasNode!.style.left;
    const initialTop = canvasNode!.style.top;

    // 1) Micro-mouvement (< 6px) ne doit pas déplacer l'élément
    await act(async () => {
      canvasNode!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 100, clientY: 100 }));
      window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 103, clientY: 102 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 103, clientY: 102 }));
    });
    await flush();
    expect(canvasNode!.style.left).toBe(initialLeft);
    expect(canvasNode!.style.top).toBe(initialTop);

    // 2) Passer en édition texte (F2 ou double-clic) puis coller dans le champ sans coller en haut de la feuille
    await act(async () => {
      canvasNode!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await flush();

    const editableField = canvasNode!.querySelector<HTMLElement>('[contenteditable="true"]');
    expect(editableField).not.toBeNull();
    await act(async () => {
      editableField!.focus();
    });

    // Sélectionner tout le texte de la zone avant de coller
    const sel = window.getSelection();
    if (sel && editableField!.firstChild) {
      const range = document.createRange();
      range.selectNodeContents(editableField!);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/plain' ? 'Texte collé proprement' : ''),
      };
      editableField!.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    expect(editableField!.textContent).toContain('Texte collé proprement');
    // Le collage dans la zone ne doit pas avoir ajouté de bloc fluide sur la feuille
    const flowNodes = sheet.querySelectorAll('[data-flow-block-id]');
    expect(
      Array.from(flowNodes).some((n) => n.textContent?.includes('Texte collé proprement'))
    ).toBe(false);

    // Glisser à l'intérieur d'un élément en cours d'édition ne doit pas le déplacer
    await act(async () => {
      editableField!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 120, clientY: 120 }));
      window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 190, clientY: 190 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 190, clientY: 190 }));
    });
    await flush();
    expect(canvasNode!.style.left).toBe(initialLeft);
    expect(canvasNode!.style.top).toBe(initialTop);

    // 3) Aucune barre flottante au-dessus de l'élément : toutes les actions vivent dans le menu clic droit
    expect(
      Array.from(sheet.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === '+Contour')
    ).toBeUndefined();
    expect(
      Array.from(sheet.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Transp.')
    ).toBeUndefined();

    // Menu contextuel au clic droit sur l'élément
    await act(async () => {
      canvasNode!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 180 }));
    });
    await flush();

    const contextMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
    expect(contextMenu).not.toBeNull();
    expect(contextMenu!.textContent).toContain('Verrouiller la position');
    expect(contextMenu!.textContent).toContain('Agrandir le texte (A+)');
    expect(contextMenu!.textContent).toContain('Réduire le texte (A-)');
    expect(contextMenu!.textContent).toContain('Fond transparent (Transp.)');
    expect(contextMenu!.textContent).toContain('Dupliquer');
    expect(contextMenu!.textContent).toContain('Supprimer');

    // Verrouiller la position depuis le menu contextuel
    const lockItem = Array.from(contextMenu!.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')).find((b) =>
      b.textContent?.includes('Verrouiller la position')
    );
    expect(lockItem).toBeDefined();
    await act(async () => {
      lockItem!.click();
    });
    await flush();
    expect(document.body.querySelector('[data-testid="bs-context-menu"]')).toBeNull();

    // Un glisser-déposer sur le bouton/cadre d'un élément verrouillé ne déplace pas l'objet
    await act(async () => {
      canvasNode!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 100, clientY: 100 }));
      window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 220, clientY: 220 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 220, clientY: 220 }));
    });
    await flush();
    expect(canvasNode!.style.left).toBe(initialLeft);
    expect(canvasNode!.style.top).toBe(initialTop);

    // 4) Ouverture du menu contextuel au clavier (Shift+F10 / ContextMenu) puis fermeture avec Échap
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }));
    });
    await flush();
    const kbMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
    expect(kbMenu).not.toBeNull();
    expect(kbMenu!.textContent).toContain('Déverrouiller la position');

    await act(async () => {
      kbMenu!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    await flush();
    expect(document.body.querySelector('[data-testid="bs-context-menu"]')).toBeNull();

    // 5) Clic droit sur la feuille vide, la règle, les miniatures et la zone autour de la page
    await act(async () => {
      sheet.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 80 }));
    });
    await flush();
    const sheetMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
    expect(sheetMenu).not.toBeNull();
    expect(sheetMenu!.textContent).toContain('Nouveau paragraphe');
    expect(sheetMenu!.textContent).toContain('Insérer un saut de page');
    expect(sheetMenu!.textContent).toContain('Ajouter une zone de texte libre');

    const rulerEl = container.querySelector<HTMLElement>('[data-testid="bs-ruler"]');
    if (rulerEl) {
      await act(async () => {
        rulerEl.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 120, clientY: 10 }));
      });
      await flush();
      const rulerMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
      expect(rulerMenu).not.toBeNull();
      expect(rulerMenu!.textContent).toContain('Ajouter un repère');
    }

    const viewportDesk = container.querySelector<HTMLElement>('[data-testid="bs-viewport-scroll"]');
    expect(viewportDesk).not.toBeNull();
    await act(async () => {
      viewportDesk!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 24, clientY: 240 }));
    });
    await flush();
    const deskMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
    expect(deskMenu).not.toBeNull();
    expect(deskMenu!.textContent).toContain('Nouveau paragraphe');

    const thumbEl = container.querySelector<HTMLElement>('[data-bs-page-thumb]');
    if (thumbEl) {
      await act(async () => {
        thumbEl.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 60, clientY: 120 }));
      });
      await flush();
      const thumbMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]');
      expect(thumbMenu).not.toBeNull();
      expect(thumbMenu!.textContent).toContain('Dupliquer cette page');
    }

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 30000);

  it('exposes target-aware settings on right-click and renders only the selected function in RightInspector', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    );
    expect(model1Btn).toBeDefined();
    await act(async () => {
      model1Btn!.click();
    });
    await flush();

    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    const textNode = sheet.querySelector<HTMLElement>('[data-bs-canvas-element="true"]')!;
    expect(textNode).not.toBeNull();

    // 1) Clic droit sur une forme -> affiche ses réglages dédiés, et choisir "Couleurs, fond & contour" n'affiche QUE cette section sur le côté
    await act(async () => {
      textNode.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 160, clientY: 160 }));
    });
    await flush();

    const textMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]')!;
    expect(textMenu).not.toBeNull();
    expect(textMenu.textContent).toContain('Forme, texte & symétrie');
    expect(textMenu.textContent).toContain('Couleurs, fond & contour');
    expect(textMenu.textContent).toContain('Police & Typographie');
    expect(textMenu.textContent).toContain('Dimensions, position & opacité');

    const appearanceBtn = Array.from(textMenu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')).find((b) =>
      b.textContent?.includes('Couleurs, fond & contour')
    );
    expect(appearanceBtn).toBeDefined();
    await act(async () => {
      appearanceBtn!.click();
    });
    await flush();

    const asides = Array.from(container.querySelectorAll('aside'));
    const rightInspector = asides[asides.length - 1];
    expect(rightInspector.querySelector('[data-testid="bs-inspector-title"]')?.textContent).toContain('Couleurs, Fond & Contour');
    expect(rightInspector.textContent).toContain('Apparence, Fond & Contour');
    expect(rightInspector.textContent).not.toContain('Dimensions & Position (mm)');
    expect(rightInspector.textContent).not.toContain('Propriétés de la forme');
    expect(rightInspector.textContent).toContain('Tout afficher');

    // 2) Clic droit -> "Police & Typographie" n'affiche QUE la typographie (Google Fonts + style du texte) sans Duos
    await act(async () => {
      textNode.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 160, clientY: 160 }));
    });
    await flush();
    const textMenu2 = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]')!;
    const typoBtn = Array.from(textMenu2.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')).find((b) =>
      b.textContent?.includes('Police & Typographie')
    );
    expect(typoBtn).toBeDefined();
    await act(async () => {
      typoBtn!.click();
    });
    await flush();

    expect(rightInspector.querySelector('[data-testid="bs-inspector-title"]')?.textContent).toContain('Police & Typographie');
    expect(rightInspector.querySelector('[aria-label="Sélecteur typographique Google Fonts"]')).not.toBeNull();
    expect(rightInspector.textContent).toContain('Style du texte');
    expect(rightInspector.textContent).not.toContain('Duos (Titre + Corps)');

    // 3) Insérer une icône -> clic droit dessus ne propose PAS "Police & Typographie", et "Couleurs & style de l’icône" n'affiche que l'icône
    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    );
    await act(async () => {
      insertionTab!.click();
    });
    await flush();
    const iconSearch = container.querySelector<HTMLInputElement>('input[aria-label="Rechercher une icône"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(iconSearch, 'crayon');
      iconSearch.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const pencilBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Insérer l\'icône Pencil"]')!;
    await act(async () => {
      pencilBtn.click();
    });
    await flush();

    const iconNode = sheet.querySelector('svg.lucide-pencil')?.closest('[data-bs-canvas-element="true"]') as HTMLElement;
    expect(iconNode).not.toBeNull();
    await act(async () => {
      iconNode.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 140, clientY: 140 }));
    });
    await flush();

    const iconMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]')!;
    expect(iconMenu.textContent).toContain('Couleurs & style de l’icône');
    expect(iconMenu.textContent).not.toContain('Police & Typographie');
    const iconStyleItem = Array.from(iconMenu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')).find((b) =>
      b.textContent?.includes('Couleurs & style de l’icône')
    )!;
    await act(async () => {
      iconStyleItem.click();
    });
    await flush();

    expect(rightInspector.textContent).toContain('Icône vectorielle');
    expect(rightInspector.textContent).not.toContain('Dimensions & Position (mm)');
    expect(rightInspector.textContent).not.toContain('Apparence, Fond & Contour');

    // 4) Clic droit sur la feuille -> "Format & orientation de page" n'affiche QUE le format sans marges ni arrière-plan
    await act(async () => {
      sheet.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 80 }));
    });
    await flush();
    const sheetMenu = document.body.querySelector<HTMLElement>('[data-testid="bs-context-menu"]')!;
    const fmtItem = Array.from(sheetMenu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')).find((b) =>
      b.textContent?.includes('Format & orientation de page')
    );
    expect(fmtItem).toBeDefined();
    await act(async () => {
      fmtItem!.click();
    });
    await flush();

    expect(rightInspector.querySelector('select[aria-label="Format de la page active"]')).not.toBeNull();
    expect(rightInspector.textContent).not.toContain('Afficher les repères de marges');
    expect(rightInspector.textContent).not.toContain('Arrière-plan de cette page');

    // 5) "Tout afficher" restaure les onglets complets
    const showAllBtn = Array.from(rightInspector.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Tout afficher')
    )!;
    await act(async () => {
      showAllBtn.click();
    });
    await flush();
    expect(rightInspector.textContent).toContain('Afficher les repères de marges');
    expect(rightInspector.querySelector('button[title="Styles"]')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 20000);

  it('automatically renders equations pasted on blank pages and inside didactic zones without opening EquationModal', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    // 1) Créer un document vierge et coller une équation directement sur la feuille
    await openModelsSection(container);
    const createBlankBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Document vierge')
    )!;
    expect(createBlankBtn).toBeDefined();
    await act(async () => {
      createBlankBtn.click();
    });
    await flush();

    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    expect(sheet).not.toBeNull();

    const quadFormula = '$$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$';
    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/plain' ? quadFormula : ''),
      };
      sheet.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    // L'équation doit être rendue en KaTeX visuel directement sur la page sans ouvrir de modale
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(sheet.querySelector('.katex')).not.toBeNull();
    expect(sheet.querySelector('.katex .mfrac')).not.toBeNull();
    expect(sheet.textContent).not.toContain('$$\\frac');

    // 2) Passer en manuel scolaire, insérer un bloc didactique et coller une équation dans sa zone d'écriture
    const prefsBtn = container.querySelector<HTMLButtonElement>('button[title="Paramètres et préférences"]')!;
    await act(async () => {
      prefsBtn.click();
    });
    await flush();
    const catSelect = container.querySelector<HTMLSelectElement>('select[aria-label="Type d\'ouvrage et interface"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(catSelect, 'livres-scolaires');
      catSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();
    const closePrefsBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Fermer la fenêtre"]')!;
    await act(async () => {
      closePrefsBtn.click();
    });
    await flush();

    const insertionTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Insertion'
    )!;
    await act(async () => {
      insertionTab.click();
    });
    await flush();

    const libBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Bibliothèque universelle')
    )!;
    expect(libBtn).toBeDefined();
    await act(async () => {
      libBtn.click();
    });
    await flush();

    const galleryDialog = container.querySelector('[role="dialog"][aria-label="Galerie des blocs didactiques et modèles"]')!;
    const searchInput = galleryDialog.querySelector<HTMLInputElement>('input[aria-label="Rechercher un bloc didactique"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'Vrai ou faux');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    const trueFalseBtn = Array.from(galleryDialog.querySelectorAll<HTMLButtonElement>('aside button')).find((b) =>
      b.textContent?.includes('Vrai ou faux')
    )!;
    expect(trueFalseBtn).toBeDefined();
    await act(async () => {
      trueFalseBtn.click();
    });
    await flush();

    const insertModelBtn = Array.from(galleryDialog.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Insérer ce modèle')
    )!;
    await act(async () => {
      insertModelBtn.click();
    });
    await flush();

    const affAContent = Array.from(sheet.querySelectorAll<HTMLElement>('[data-callout-part="zone"][data-zone-field="content"]')).find(
      (el) => el.textContent?.includes('Affirmation A')
    )!;
    expect(affAContent).toBeDefined();

    await act(async () => {
      affAContent.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await flush();

    const zoneEditable = sheet.querySelector<HTMLElement>('[aria-label="Contenu Affirmation 1"][contenteditable="true"]')!;
    expect(zoneEditable).not.toBeNull();
    await act(async () => {
      zoneEditable.focus();
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(zoneEditable);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/plain' ? 'Si a ≠ 0, $x = \\frac{-b}{2a}$' : ''),
      };
      zoneEditable.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    expect(zoneEditable.querySelector('.katex')).not.toBeNull();
    expect(zoneEditable.querySelector('[data-bs-math]')?.getAttribute('data-bs-math')).toBe('$x = \\frac{-b}{2a}$');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 20000);

  it('reorganizes pasted text and equations with care in PasteBookModal preview before importing into pages', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    )!;
    await act(async () => {
      model1Btn.click();
    });
    await flush();

    const pasteBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Coller un texte dans le livre"]')!;
    await act(async () => {
      pasteBtn.click();
    });
    await flush();

    const pastePage = container.querySelector('[data-paste-book-page="true"]')!;
    expect(pastePage).not.toBeNull();
    const textbox = pastePage.querySelector<HTMLDivElement>('[role="textbox"]')!;
    const previewPane = pastePage.querySelector<HTMLElement>('[aria-label="Aperçu réorganisé avant import"]')!;
    expect(previewPane).not.toBeNull();

    const rawDisorganizedText = [
      'Partie I : Algèbre linéaire',
      'Chapitre 1 : Formules fondamentales',
      '   ',
      'Voici   la   formule quadratique   classique :',
      '$$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$',
      '- Premier point sur le discriminant Δ = b² - 4ac',
      '- Deuxième point sur les racines réelles',
      'Définition : On appelle discriminant la quantité b² - 4ac.',
    ].join('\n');

    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/plain' ? rawDisorganizedText : ''),
      };
      textbox.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    // Avant même d'importer, la zone collée et la visuelle sur feuille affichent l'équation rendue, la structure, les puces, soulignements et couleurs
    expect(textbox.querySelector('.katex')).not.toBeNull();
    expect(previewPane.querySelector('.katex')).not.toBeNull();
    expect(previewPane.querySelector('.katex .mfrac')).not.toBeNull();
    expect(previewPane.querySelectorAll('[data-paste-sheet-preview="true"]').length).toBeGreaterThanOrEqual(1);
    expect(previewPane.textContent).toContain('Partie I : Algèbre linéaire');
    expect(previewPane.textContent).toContain('Chapitre 1 : Formules fondamentales');
    expect(previewPane.textContent).toContain('Premier point sur le discriminant');
    expect(previewPane.textContent).toContain('Définition');
    expect(pastePage.textContent).toContain('1 équation(s)');

    const applyBtn = Array.from(pastePage.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Mettre dans le livre')
    )!;
    await act(async () => {
      applyBtn.click();
    });
    await flush();

    expect(container.querySelector('[data-paste-book-page="true"]')).toBeNull();
    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    expect(sheet.querySelector('.katex')).not.toBeNull();
    expect(sheet.querySelector('.katex .mfrac')).not.toBeNull();
    expect(sheet.textContent).toContain('Chapitre 1 : Formules fondamentales');
    expect(sheet.textContent).toContain('Premier point sur le discriminant');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 20000);

  it('automatically converts typed and pasted powers, exponents, and sequences (x^2, 10^-3, Un, Un+1, U0) while keeping ordinary French "Un" untouched', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    // 1) Document vierge : saisie directe sur la feuille de puissances et de suites
    const newProjBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Nouveau projet')
    )!;
    await act(async () => {
      newProjBtn.click();
    });
    await flush();

    const newProjModal = container.querySelector('.bs-win-backdrop')!;
    const blankTabBtn = Array.from(newProjModal.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Document vierge')
    )!;
    await act(async () => {
      blankTabBtn.click();
    });
    await flush();

    const createBlankBtn = Array.from(newProjModal.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Créer le document vierge')
    )!;
    await act(async () => {
      createBlankBtn.click();
    });
    await flush();

    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    await act(async () => {
      sheet.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await flush();

    const editableBlock = sheet.querySelector<HTMLDivElement>('[data-flow-block-id][contenteditable="true"]')!;
    expect(editableBlock).not.toBeNull();

    // Simuler la saisie au clavier terminée par un espace : "Soit x^2 + U_n "
    await act(async () => {
      editableBlock.focus();
      editableBlock.textContent = 'Un élève calcule x^2 + U_n ';
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.setStart(editableBlock.firstChild!, editableBlock.textContent.length);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      editableBlock.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    // Conversion immédiate de "x^2 + U_n" en KaTeX visuel, tout en gardant "Un élève calcule " intact
    const renderedBlock = sheet.querySelector<HTMLDivElement>('[data-flow-block-id][contenteditable="true"]')!;
    expect(renderedBlock.querySelector('.katex .msupsub')).not.toBeNull();
    expect(renderedBlock.querySelector('[data-bs-math]')?.getAttribute('data-bs-math')).toBe('x^2 + U_n');
    expect(renderedBlock.textContent).toContain('Un élève calcule');

    // 2) PasteBookPage : coller HTML avec <sup>/<sub> et notations Un+1, U0, 10^-3
    const pasteBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Coller un texte dans le livre"]')!;
    await act(async () => {
      pasteBtn.click();
    });
    await flush();

    const pastePage = container.querySelector('[data-paste-book-page="true"]')!;
    const textbox = pastePage.querySelector<HTMLDivElement>('[role="textbox"]')!;
    const previewPane = pastePage.querySelector<HTMLElement>('[aria-label="Aperçu réorganisé avant import"]')!;
    const htmlWithPowersAndSeqs =
      '<p>Un élève étudie la suite (U<sub>n</sub>) avec U<sub>n+1</sub> = 2U<sub>n</sub> + x<sup>2</sup>, U0 = 1 et 10<sup>-3</sup>.</p>';

    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/html' ? htmlWithPowersAndSeqs : ''),
      };
      textbox.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    expect(textbox.querySelectorAll('.katex .msupsub').length).toBeGreaterThanOrEqual(3);
    expect(previewPane.querySelectorAll('.katex .msupsub').length).toBeGreaterThanOrEqual(3);
    expect(previewPane.textContent).toContain('Un élève étudie la suite');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 20000);

  it('detects pasted Markdown and HTML tables in PasteBookPage, renders them on sheet preview, and imports them into book pages', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    await openModelsSection(container);
    const model1Btn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.querySelector('h3')?.textContent?.trim() === 'Modèle 1'
    )!;
    await act(async () => {
      model1Btn.click();
    });
    await flush();

    const pasteBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Coller un texte dans le livre"]')!;
    await act(async () => {
      pasteBtn.click();
    });
    await flush();

    const pastePage = container.querySelector('[data-paste-book-page="true"]')!;
    const textbox = pastePage.querySelector<HTMLDivElement>('[role="textbox"]')!;
    const previewPane = pastePage.querySelector<HTMLElement>('[aria-label="Aperçu réorganisé avant import"]')!;

    const rawWithTable = [
      'Chapitre 1 : Bilan annuel',
      '',
      '| Indicateur | Résultat | Variation |',
      '| :--- | :---: | ---: |',
      '| Ventes | 1240 | +18 % |',
      '| Fidélité | 91 % | +6 % |',
    ].join('\n');

    await act(async () => {
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as unknown as {
        clipboardData: { getData: (type: string) => string };
      };
      pasteEvent.clipboardData = {
        getData: (type: string) => (type === 'text/plain' ? rawWithTable : ''),
      };
      textbox.dispatchEvent(pasteEvent as unknown as Event);
    });
    await flush();

    expect(textbox.querySelector('table')).not.toBeNull();
    expect(previewPane.querySelector('[data-paste-sheet-preview="true"] table')).not.toBeNull();
    expect(previewPane.textContent).toContain('Indicateur');
    expect(previewPane.textContent).toContain('1240');
    expect(pastePage.textContent).toContain('1 tableau(x)');

    const applyBtn = Array.from(pastePage.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Mettre dans le livre')
    )!;
    await act(async () => {
      applyBtn.click();
    });
    await flush();

    const sheet = container.querySelector<HTMLElement>('.bs-page-sheet')!;
    expect(sheet.querySelector('table')).not.toBeNull();
    expect(sheet.textContent).toContain('Fidélité');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 20000);

  it('opens the white-and-green AI Book Creator section from the small Dashboard button without leaving homepage', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });
    await flush();

    const aiBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Créer un livre avec l’IA"]');
    expect(aiBtn).not.toBeNull();
    expect(aiBtn!.className).toContain('bs-momo-launch-btn');
    expect(aiBtn!.textContent).toContain('Momo');

    await act(async () => {
      aiBtn!.click();
    });
    await flush();

    // Aucune modale/popup : la section Momo s'affiche directement avec fond d'image et effet Liquid Glass
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector('.bs-momo-theme')).not.toBeNull();
    expect(container.querySelector('[data-testid="momo-backdrop-image"]')).not.toBeNull();
    const section = container.querySelector('[data-testid="ai-book-creator-section"]');
    expect(section).not.toBeNull();
    expect(section!.textContent).toContain('Momo');
    expect(section!.textContent).toContain('Rédacteur éditorial IA');
    expect(section!.textContent).toContain('Coller vos consignes ou votre cahier des charges');

    const pasteBox = section!.querySelector<HTMLTextAreaElement>('textarea[aria-label="Coller vos consignes pour le livre"]');
    expect(pasteBox).not.toBeNull();

    // Retour à l'accueil bleu classique
    const backBtn = Array.from(section!.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Accueil')
    );
    expect(backBtn).toBeDefined();
    await act(async () => {
      backBtn!.click();
    });
    await flush();

    expect(container.querySelector('.bs-momo-theme')).toBeNull();
    expect(container.querySelector('[data-testid="momo-backdrop-image"]')).toBeNull();
    expect(container.querySelector('[data-testid="ai-book-creator-section"]')).toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});




