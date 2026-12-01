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

    // Ouvrir le Studio Couverture
    const coverBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Couverture'));
    await act(async () => {
      coverBtn!.click();
    });
    expect(container.textContent).toContain('Studio de Couverture à plat');

    // Tester le repli des panneaux et du ruban via Mode Focus
    const closeCoverBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.querySelector('svg.lucide-x')
    );
    if (closeCoverBtn) {
      await act(async () => {
        closeCoverBtn.click();
      });
    }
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
