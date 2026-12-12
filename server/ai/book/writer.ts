import type {
  BibliographySuggestion,
  BookDesign,
  BookOutline,
  BookRequestConfig,
  EditorialBlock,
  GlossarySuggestion,
  OutlineChapterSpec,
} from '../../../src/features/ai-book-creator/types/index.ts';
import type { AIProvider, AIUsageMetrics } from '../providers/AIProvider.ts';
import { VALID_CALLOUT_TYPES } from './catalog.ts';
import { reviewChapterOutput, sanitizeAndValidateBlocks } from './reviewer.ts';

interface RawChapterResponse {
  blocks?: unknown[];
  summaryForContinuity?: string;
  factCheckNotes?: string[];
  bibliography?: BibliographySuggestion[];
  glossary?: GlossarySuggestion[];
}

export interface ChapterWriteResult {
  blocks: EditorialBlock[];
  wordCount: number;
  summaryForContinuity: string;
  factCheckNotes: string[];
  bibliography: BibliographySuggestion[];
  glossary: GlossarySuggestion[];
  modelId: string;
  usage: AIUsageMetrics;
}

export async function writeChapterStep(params: {
  provider: AIProvider;
  config: BookRequestConfig;
  outline: BookOutline;
  design: BookDesign;
  chapter: OutlineChapterSpec;
  previousSummaries: { number: string; title: string; summary: string }[];
  customGuidance?: string;
}): Promise<ChapterWriteResult> {
  const { provider, config, outline, design, chapter, previousSummaries, customGuidance } = params;

  const continuityBlock =
    previousSummaries.length > 0
      ? previousSummaries
          .slice(-5)
          .map((s) => `- Chapitre ${s.number} (${s.title}) : ${s.summary}`)
          .join('\n')
      : 'Premier chapitre du livre : poser les bases clairement sans supposer de notions non encore introduites.';

  const visualRules =
    config.visualMode === 'text-only'
      ? `Mode TEXTE UNIQUEMENT : n'ajoute aucun bloc "table", "chart", "figure" ni "callout" décoratif. Concentre-toi sur une rédaction fluide en "heading", "paragraph", "list", "quote". N'émets JAMAIS de bloc "pageBreak".`
      : `Mode REPRÉSENTATIONS ÉDITORIALES (${config.visualMode}) :
- NE JAMAIS générer d'image raster ni d'URL d'image externe.
- NE JAMAIS émettre de bloc "pageBreak" : la pagination et les sauts de chapitre sont gérés automatiquement.
- Rythme visuel et cohérence éditoriale :
  * Alterne prose narrative, citations ("quote"), listes claires, encadrés structurés ("callout"), tableaux ("table"), graphiques ("chart") et figures schématiques ("figure").
  * N'empile JAMAIS deux encadrés, graphiques ou figures consécutifs sans au moins un paragraphe d'introduction ou d'analyse entre eux : chaque élément visuel doit être introduit et commenté à sa juste place dans le texte.
  * Pour les "callout" (variantes valides : ${VALID_CALLOUT_TYPES.join(', ')}), varie les "layoutVariant" avec "zones" (ex: numbered-steps, two-columns, checklist, comparison, timeline, pull-quote, qcm) pour créer une mise en page de revue/manuel soignée (styles de l'ouvrage : callout "${design.components.calloutStyle}", tableaux "${design.components.tableStyle}", citations "${design.components.quoteStyle}").
  * Pour chaque "figure" (process | cycle | hierarchy | comparison | timeline | concept-map | geometric), privilégie 3 à 5 nœuds (max 6) avec un label court et percutant (2 à 5 mots) et un détail synthétique (5 à 12 mots) afin que le schéma reste grand, aéré et parfaitement lisible sur la page.
  * Pour chaque "chart" (column | bar | line | pie | donut | area | radar), assure-toi que les données sont réalistes et directement analysées dans le paragraphe voisin.
  * Pour "equation", utilise du LaTeX pur uniquement si le sujet le justifie.
Plan suggéré pour ce chapitre : encadrés [${chapter.suggestedElements.callouts.join(', ')}], tableaux ~${chapter.suggestedElements.tables}, graphiques ~${chapter.suggestedElements.charts}, figures ~${chapter.suggestedElements.figures}, exercices ~${chapter.suggestedElements.exercises}, équations ~${chapter.suggestedElements.equations}.`;

  const systemInstruction = `Tu es un auteur éditorial chevronné et maquettiste de contenu.
Tu rédiges un seul chapitre complet d'un livre structuré en JSON strict pour BookStudio.
Règles impératives :
1. Respecte fidèlement le style (${config.writingStyle}), le ton (${config.tone}), le niveau de détail (${config.detailLevel}), le vocabulaire (${config.vocabularyLevel}), la langue (${config.language}) et la cohérence avec les chapitres précédents.
2. Vise sérieusement la longueur demandée (~${chapter.targetWords} mots) avec un contenu dense, vivant, incarné et sans remplissage creux ni paragraphes vides.
3. N'émets jamais de bloc "pageBreak" ni de titre de chapitre redondant en début de liste (commence directement par un paragraphe d'accroche ou la première section H2).
4. N'invente pas de statistiques précises non sourcées : si un chiffre ou une référence historique mérite vérification humaine, mentionne-le dans "factCheckNotes".
5. Réponds uniquement en JSON valide.`;

  const prompt = `Rédige le chapitre ${chapter.number} : « ${chapter.title} » du livre « ${outline.title} ».

Contexte global du livre :
- Catégorie : ${config.bookType} · Public : ${config.targetAudience} (niveau ${config.readerLevel})
- Objectif global : ${outline.objective}
- Palette / Direction artistique : thème ${design.themeId}, polices ${design.typography.headingFont} / ${design.typography.bodyFont}
${config.specificInstructions ? `- Instructions générales : ${config.specificInstructions}` : ''}
${customGuidance ? `- Consigne supplémentaire pour ce chapitre : ${customGuidance}` : ''}

Continuité avec les chapitres précédents :
${continuityBlock}

Cahier des charges de CE chapitre :
${chapter.partTitle ? `- Partie : ${chapter.partTitle}` : ''}
- Résumé prévu : ${chapter.summary}
- Objectif du chapitre : ${chapter.objective}
- Volume cible : environ ${chapter.targetWords} mots (~${chapter.estimatedPages} pages)
- Sections obligatoires :
${chapter.sections
  .map(
    (s, i) =>
      `  ${i + 1}. ${s.title} — ${s.summary} (points clés : ${s.keyPoints.join('; ')})`
  )
  .join('\n')}
- Exemples concrets demandés : ${config.includeExamples ? 'Oui' : 'Non'}
- Exercices / QCM en fin de chapitre : ${config.includeExercises ? 'Oui (avec pistes de correction si pertinent)' : 'Non'}

${visualRules}

Format JSON attendu :
{
  "blocks": [
    { "type": "heading", "level": 2, "content": "Titre de section" },
    { "type": "paragraph", "content": "Paragraphe rédigé avec richesse..." },
    { "type": "callout", "variant": "objectif", "title": "Objectif du chapitre", "content": "...", "layoutVariant": "checklist", "zones": [{"label": "Cap 1", "content": "..."}] },
    { "type": "table", "caption": "...", "headers": ["Critère", "Option A", "Option B"], "rows": [["Coût", "Faible", "Élevé"]] },
    { "type": "chart", "chartType": "column", "title": "...", "labels": ["2022", "2023", "2024"], "series": [{"name": "Indice", "values": [42, 58, 74]}], "caption": "..." },
    { "type": "figure", "figureKind": "process", "title": "...", "alt": "Description accessible", "caption": "...", "nodes": [{"label": "Étape 1", "detail": "..."}, {"label": "Étape 2", "detail": "..."}] },
    { "type": "list", "ordered": false, "items": ["...", "..."] },
    { "type": "quote", "content": "...", "attribution": "..." }
  ],
  "summaryForContinuity": "Résumé factuel de 3 à 5 phrases de ce qui vient d'être établi dans ce chapitre pour garder une continuité parfaite avec le suivant.",
  "factCheckNotes": ["Point ou chiffre à vérifier par l'auteur si applicable"],
  "bibliography": [
    { "key": "Ref1", "author": "Nom, P.", "title": "Titre de référence", "year": "2023", "publisher": "Éditeur" }
  ],
  "glossary": [
    { "term": "Concept clé", "definition": "Définition claire et concise." }
  ]
}`;

  const tier = config.modelTier;
  const maxOutputTokens =
    tier === 'standard'
      ? Math.min(24576, Math.max(8192, Math.round(chapter.targetWords * 2.5) + 4096))
      : Math.min(16384, Math.max(4096, Math.round(chapter.targetWords * 2.2) + 2000));

  const res = await provider.generateStructuredJson<RawChapterResponse>({
    tier,
    thinkingLevel: tier === 'standard' ? 'LOW' : undefined,
    systemInstruction,
    prompt,
    maxOutputTokens,
  });

  const rawBlocks = Array.isArray(res.data?.blocks) ? res.data.blocks : [];
  const validatedBlocks = sanitizeAndValidateBlocks(rawBlocks);

  if (validatedBlocks.length === 0) {
    throw new Error(`Le modèle n'a produit aucun bloc éditorial valide pour le chapitre ${chapter.number}.`);
  }

  const reviewed = reviewChapterOutput({
    blocks: validatedBlocks,
    targetWords: chapter.targetWords,
    factCheckNotes: Array.isArray(res.data?.factCheckNotes) ? res.data.factCheckNotes : [],
    bibliography: Array.isArray(res.data?.bibliography) ? res.data.bibliography : [],
    glossary: Array.isArray(res.data?.glossary) ? res.data.glossary : [],
  });

  return {
    blocks: reviewed.blocks,
    wordCount: reviewed.wordCount,
    summaryForContinuity:
      typeof res.data?.summaryForContinuity === 'string' && res.data.summaryForContinuity.trim()
        ? res.data.summaryForContinuity.trim().slice(0, 1200)
        : chapter.summary,
    factCheckNotes: reviewed.factCheckNotes,
    bibliography: reviewed.bibliography,
    glossary: reviewed.glossary,
    modelId: res.modelId,
    usage: res.usage,
  };
}
