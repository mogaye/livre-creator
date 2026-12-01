import type { BookDocument } from '../model/types';
import { getPlainTextFromRuns, type DocumentLayoutResult } from '../layout/paginator';

export type PreflightSeverity = 'error' | 'warning' | 'info';

export interface PreflightIssue {
  id: string;
  severity: PreflightSeverity;
  category: 'typographie' | 'structure' | 'mise-en-page' | 'prepresse' | 'medias';
  pageIndex: number;
  targetId?: string;
  targetType?: 'block' | 'element';
  title: string;
  description: string;
  suggestion: string;
  autoFixKey?: 'fix-fr-punctuation' | 'fix-double-spaces';
}

export function runPreflightCheck(doc: BookDocument, layout: DocumentLayoutResult): PreflightIssue[] {
  const issues: PreflightIssue[] = [];
  let seq = 1;
  const nextId = () => `pf_${seq++}`;

  // 1. Contrôle hiérarchie des titres & typographie française sur le flux
  let lastHeadingLevel = 0;
  let hasToc = false;

  for (const block of doc.flow) {
    const pageIndex = layout.blockPageMap[block.id] ?? 0;
    const text = getPlainTextFromRuns(block.runs);

    if (block.type === 'toc') {
      hasToc = true;
    }

    if (block.type === 'heading') {
      const level = block.level ?? 1;
      if (lastHeadingLevel > 0 && level > lastHeadingLevel + 1) {
        issues.push({
          id: nextId(),
          severity: 'warning',
          category: 'structure',
          pageIndex,
          targetId: block.id,
          targetType: 'block',
          title: `Saut de niveau de titre (Titre ${lastHeadingLevel} → Titre ${level})`,
          description: `Le titre « ${text || 'Sans titre'} » saute un niveau hiérarchique, ce qui perturbe le sommaire automatique.`,
          suggestion: `Passez ce bloc en Titre ${lastHeadingLevel + 1}.`,
        });
      }
      lastHeadingLevel = level;
    }

    if (text) {
      // Doubles espaces
      if (/ {2,}/.test(text)) {
        issues.push({
          id: nextId(),
          severity: 'info',
          category: 'typographie',
          pageIndex,
          targetId: block.id,
          targetType: 'block',
          title: 'Espaces multiples détectés',
          description: `Plusieurs espaces consécutifs ont été détectés dans « ${text.slice(0, 42)}… ».`,
          suggestion: 'Normaliser en espaces simples.',
          autoFixKey: 'fix-double-spaces',
        });
      }

      // Typographie française : espace avant ; ! ? :
      if (/[A-Za-zÀ-ÿ0-9\)][;!?]/.test(text)) {
        issues.push({
          id: nextId(),
          severity: 'info',
          category: 'typographie',
          pageIndex,
          targetId: block.id,
          targetType: 'block',
          title: 'Typographie française : ponctuation haute sans espace',
          description: `Un signe « ; », « ! » ou « ? » est collé au mot précédent dans « ${text.slice(0, 42)}… ».`,
          suggestion: 'Insérer une espace fine insécable avant la ponctuation haute.',
          autoFixKey: 'fix-fr-punctuation',
        });
      }

      // Mots répétés consécutifs ("le le", "de de")
      const dupMatch = text.match(/\b([a-zà-ÿ]{2,})\s+\1\b/i);
      if (dupMatch) {
        issues.push({
          id: nextId(),
          severity: 'warning',
          category: 'typographie',
          pageIndex,
          targetId: block.id,
          targetType: 'block',
          title: `Doublon de mot détecté (« ${dupMatch[1]} ${dupMatch[1]} »)`,
          description: `Répétition probable dans le texte sur la page ${pageIndex + 1}.`,
          suggestion: 'Supprimer le mot en double.',
        });
      }
    }

    if (block.type === 'image-inline' && !block.image?.alt?.trim()) {
      issues.push({
        id: nextId(),
        severity: 'warning',
        category: 'medias',
        pageIndex,
        targetId: block.id,
        targetType: 'block',
        title: 'Image intégrée sans texte alternatif',
        description: `L’image de la page ${pageIndex + 1} ne possède pas de description alternative (accessibilité / EPUB).`,
        suggestion: 'Ajoutez un texte alternatif descriptif.',
      });
    }
  }

  // 2. Sommaire manquant pour un document multi-chapitres
  if (doc.chapters.length >= 2 && !hasToc) {
    issues.push({
      id: nextId(),
      severity: 'info',
      category: 'structure',
      pageIndex: 0,
      title: 'Aucun sommaire automatique inséré',
      description: `Votre document contient ${doc.chapters.length} chapitres mais aucun bloc Sommaire.`,
      suggestion: 'Insérez un Sommaire automatique depuis l’onglet Références.',
    });
  }

  // 3. Contrôle des pages vides et éléments hors zone / marges
  for (const page of layout.pages) {
    if (!page.isParityBlank && page.flowSlices.length === 0 && page.elements.length === 0) {
      issues.push({
        id: nextId(),
        severity: 'warning',
        category: 'mise-en-page',
        pageIndex: page.pageIndex,
        title: `Page ${page.pageNumber} entièrement vide`,
        description: 'Cette page ne contient ni texte fluide ni élément graphique libre.',
        suggestion: 'Supprimez la page ou ajoutez du contenu.',
      });
    }

    for (const el of page.elements) {
      if (!el.visible) continue;

      if (
        el.xMm < 0 ||
        el.yMm < 0 ||
        el.xMm + el.widthMm > page.widthMm + 0.5 ||
        el.yMm + el.heightMm > page.heightMm + 0.5
      ) {
        issues.push({
          id: nextId(),
          severity: 'error',
          category: 'prepresse',
          pageIndex: page.pageIndex,
          targetId: el.id,
          targetType: 'element',
          title: `Élément « ${el.layerName} » hors format de page`,
          description: `L’objet dépasse les limites physiques (${page.widthMm} × ${page.heightMm} mm) de la page ${page.pageNumber}.`,
          suggestion: 'Recadrez ou alignez l’objet à l’intérieur de la page.',
        });
      } else if (
        el.xMm < page.safetyMarginMm ||
        el.yMm < page.safetyMarginMm ||
        el.xMm + el.widthMm > page.widthMm - page.safetyMarginMm ||
        el.yMm + el.heightMm > page.heightMm - page.safetyMarginMm
      ) {
        issues.push({
          id: nextId(),
          severity: 'warning',
          category: 'prepresse',
          pageIndex: page.pageIndex,
          targetId: el.id,
          targetType: 'element',
          title: `Élément « ${el.layerName} » dans la zone de coupe`,
          description: `L’objet s’approche à moins de ${page.safetyMarginMm} mm du bord de coupe et risque d’être rogné à l’impression.`,
          suggestion: 'Éloignez l’élément des bords ou élargissez-le jusqu’au fond perdu s’il s’agit d’un fond.',
        });
      }

      if (el.type === 'image' && !el.imageData?.alt?.trim()) {
        issues.push({
          id: nextId(),
          severity: 'info',
          category: 'medias',
          pageIndex: page.pageIndex,
          targetId: el.id,
          targetType: 'element',
          title: `Image « ${el.layerName} » sans texte alternatif`,
          description: 'Bonne pratique éditoriale : renseignez une légende ou un texte alternatif.',
          suggestion: 'Renseignez le champ Texte alternatif dans le panneau de droite.',
        });
      }
    }
  }

  // 4. Vérification prépresse globale (fonds perdus & ISBN)
  const minBleed = Math.min(...doc.sections.map((s) => s.bleedMm));
  if (minBleed < 2) {
    issues.push({
      id: nextId(),
      severity: 'info',
      category: 'prepresse',
      pageIndex: 0,
      title: 'Fond perdu inférieur à 2 mm',
      description: 'Les imprimeurs recommandent généralement un fond perdu de 3 mm pour les livres avec fonds colorés.',
      suggestion: 'Réglez le fond perdu à 3 mm dans Mise en page.',
    });
  }

  if (doc.cover.enabled && !doc.cover.isbn.trim()) {
    issues.push({
      id: nextId(),
      severity: 'warning',
      category: 'prepresse',
      pageIndex: 0,
      title: 'Code ISBN manquant sur la couverture',
      description: 'La quatrième de couverture est active mais aucun numéro ISBN n’est renseigné.',
      suggestion: 'Complétez le champ ISBN dans le Studio Couverture.',
    });
  }

  return issues;
}

export function autoFixTypography(doc: BookDocument, fixKey: 'fix-fr-punctuation' | 'fix-double-spaces'): BookDocument {
  return {
    ...doc,
    flow: doc.flow.map((blk) => ({
      ...blk,
      runs: blk.runs.map((run) => {
        let txt = run.text;
        if (fixKey === 'fix-double-spaces') {
          txt = txt.replace(/ {2,}/g, ' ');
        } else if (fixKey === 'fix-fr-punctuation') {
          txt = txt.replace(/([A-Za-zÀ-ÿ0-9\)])([;!?])/g, '$1\u00A0$2');
        }
        return txt === run.text ? run : { ...run, text: txt };
      }),
    })),
  };
}
