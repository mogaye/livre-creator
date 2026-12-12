import type {
  BookOutline,
  BookRequestConfig,
  OutlineChapterSpec,
} from '../../../src/features/ai-book-creator/types/index.ts';
import type { AIProvider, AIUsageMetrics } from '../providers/AIProvider.ts';
import { BookOutlineSchema } from '../schemas.ts';

function sanitizeId(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48);
  }
  return fallback;
}

export function normalizeBookOutline(raw: Record<string, unknown>, config: BookRequestConfig): BookOutline {
  const rawChapters = Array.isArray(raw.chapters) ? raw.chapters : [];
  const defaultChapterCount = Math.max(3, Math.min(18, Math.round(config.targetPages / 14)));
  const perChapterWordsDefault = Math.max(
    300,
    Math.round(config.targetWords / Math.max(1, rawChapters.length || defaultChapterCount))
  );

  const chapters: OutlineChapterSpec[] = rawChapters.slice(0, 40).map((item, idx) => {
    const ch = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawSections = Array.isArray(ch.sections) ? ch.sections : [];
    const sections =
      rawSections.length > 0
        ? rawSections.slice(0, 15).map((s, sIdx) => {
            const sec = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
            const rawKps = Array.isArray(sec.keyPoints) ? sec.keyPoints : [];
            return {
              id: sanitizeId(sec.id, `sec-${idx + 1}-${sIdx + 1}`),
              title:
                typeof sec.title === 'string' && sec.title.trim()
                  ? sec.title.trim().slice(0, 200)
                  : `Section ${sIdx + 1}`,
              summary:
                typeof sec.summary === 'string'
                  ? sec.summary.trim().slice(0, 600)
                  : '',
              keyPoints: rawKps
                .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
                .map((k) => k.trim().slice(0, 240))
                .slice(0, 12),
            };
          })
        : [
            {
              id: `sec-${idx + 1}-1`,
              title: 'Introduction et enjeux',
              summary: 'Mise en contexte du chapitre.',
              keyPoints: ['Cadre général', 'Notions clés'],
            },
            {
              id: `sec-${idx + 1}-2`,
              title: 'Développement principal',
              summary: 'Analyse détaillée et illustrations concrètes.',
              keyPoints: ['Analyse structurée', 'Applications pratiques'],
            },
          ];

    const rawSug = (ch.suggestedElements && typeof ch.suggestedElements === 'object'
      ? ch.suggestedElements
      : {}) as Record<string, unknown>;

    const targetWords = Math.min(15000, Math.max(200, Math.round(Number(ch.targetWords) || perChapterWordsDefault)));
    const estimatedPages = Math.min(
      80,
      Math.max(1, Math.round(Number(ch.estimatedPages) || Math.max(2, targetWords / 300)))
    );

    const allowVisuals = config.visualMode !== 'text-only';
    const richVisuals = config.visualMode === 'rich-visual';

    return {
      id: sanitizeId(ch.id, `ch-${idx + 1}`),
      number:
        typeof ch.number === 'string' && ch.number.trim()
          ? ch.number.trim().slice(0, 20)
          : `${idx + 1}`,
      partTitle:
        typeof ch.partTitle === 'string' && ch.partTitle.trim()
          ? ch.partTitle.trim().slice(0, 160)
          : undefined,
      title:
        typeof ch.title === 'string' && ch.title.trim().length >= 2
          ? ch.title.trim().slice(0, 200)
          : `Chapitre ${idx + 1}`,
      summary:
        typeof ch.summary === 'string' && ch.summary.trim().length >= 5
          ? ch.summary.trim().slice(0, 1200)
          : `Développement structuré du chapitre ${idx + 1} autour de ${config.subject}.`,
      objective:
        typeof ch.objective === 'string' && ch.objective.trim().length >= 3
          ? ch.objective.trim().slice(0, 500)
          : `Maîtriser les concepts clés du chapitre ${idx + 1}.`,
      targetWords,
      estimatedPages,
      sections,
      suggestedElements: {
        callouts: allowVisuals
          ? (Array.isArray(rawSug.callouts) ? rawSug.callouts : ['definition', 'retenir'])
              .filter((c): c is string => typeof c === 'string')
              .slice(0, 10)
          : [],
        tables: allowVisuals ? Math.min(6, Math.max(0, Math.round(Number(rawSug.tables) || (richVisuals ? 1 : 0)))) : 0,
        charts: allowVisuals ? Math.min(3, Math.max(0, Math.round(Number(rawSug.charts) || 0))) : 0,
        figures: allowVisuals ? Math.min(4, Math.max(0, Math.round(Number(rawSug.figures) || (richVisuals ? 1 : 0)))) : 0,
        exercises: config.includeExercises
          ? Math.min(8, Math.max(0, Math.round(Number(rawSug.exercises) || 1)))
          : 0,
        equations: allowVisuals ? Math.min(8, Math.max(0, Math.round(Number(rawSug.equations) || 0))) : 0,
      },
      sourcesToVerify: Array.isArray(ch.sourcesToVerify)
        ? ch.sourcesToVerify.filter((s): s is string => typeof s === 'string').slice(0, 10)
        : [],
    };
  });

  if (chapters.length === 0) {
    throw new Error('Le plan généré ne contient aucun chapitre exploitable.');
  }

  const totalTargetWords = chapters.reduce((acc, ch) => acc + ch.targetWords, 0);
  const estimatedPages = Math.max(
    config.targetPages,
    chapters.reduce((acc, ch) => acc + ch.estimatedPages, 0) + 4
  );

  const parts = Array.isArray(raw.parts)
    ? raw.parts.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).slice(0, 20)
    : Array.from(
        new Set(
          chapters
            .map((c) => c.partTitle)
            .filter((p): p is string => Boolean(p && p.trim().length > 0))
        )
      );

  const normalized: BookOutline = {
    title:
      typeof raw.title === 'string' && raw.title.trim().length >= 2
        ? raw.title.trim().slice(0, 200)
        : config.title,
    subtitle:
      typeof raw.subtitle === 'string'
        ? raw.subtitle.trim().slice(0, 260)
        : config.subtitle || '',
    globalSummary:
      typeof raw.globalSummary === 'string' && raw.globalSummary.trim().length >= 10
        ? raw.globalSummary.trim().slice(0, 2500)
        : config.description.slice(0, 1000),
    objective:
      typeof raw.objective === 'string' && raw.objective.trim().length >= 3
        ? raw.objective.trim().slice(0, 600)
        : config.objective,
    targetAudience:
      typeof raw.targetAudience === 'string' && raw.targetAudience.trim().length >= 2
        ? raw.targetAudience.trim().slice(0, 240)
        : config.targetAudience,
    parts,
    chapters,
    totalTargetWords,
    estimatedPages,
    forewordDraft:
      typeof raw.forewordDraft === 'string' ? raw.forewordDraft.trim().slice(0, 2500) : undefined,
    conclusionDraft:
      typeof raw.conclusionDraft === 'string' ? raw.conclusionDraft.trim().slice(0, 2500) : undefined,
  };

  return BookOutlineSchema.parse(normalized);
}

export async function generateBookOutline(params: {
  provider: AIProvider;
  config: BookRequestConfig;
}): Promise<{ outline: BookOutline; modelId: string; usage: AIUsageMetrics }> {
  const { provider, config } = params;
  const recommendedChapters = Math.max(3, Math.min(20, Math.round(config.targetPages / 12)));
  const manualChapterHints =
    config.outlineMode !== 'auto' && config.manualOutlineText?.trim()
      ? config.manualOutlineText
          .split(/\r?\n/)
          .filter((l) => /^\s*(?:chapitre\s+\d+|\d+[.)\-\s]+)/i.test(l.trim())).length
      : 0;
  const estimatedChapterCount = Math.max(recommendedChapters, Math.min(30, manualChapterHints));

  const manualNote =
    config.outlineMode !== 'auto' && config.manualOutlineText?.trim()
      ? `\nPLAN FOURNI PAR L'UTILISATEUR (à respecter scrupuleusement et à structurer en chapitres et sections JSON sans perdre d'idées) :\n${config.manualOutlineText.trim()}\n`
      : '';

  const refNote = config.referenceText?.trim()
    ? `\nEXTRAIT / NOTES DE RÉFÉRENCE FOURNIES :\n${config.referenceText.trim().slice(0, 8000)}\n`
    : '';

  const systemInstruction = `Tu es un directeur éditorial et architecte d'ouvrages exigeant.
Tu conçois des plans détaillés de livres cohérents, progressifs, captivants et proportionnés au volume de pages et de mots demandé.
Règles de conception :
- Chaque chapitre doit avoir un arc narratif ou pédagogique clair, sans sections redondantes ni remplissage.
- Planifie un rythme visuel varié et intelligent (encadrés structurés, tableaux comparatifs, graphiques de données, schémas vectoriels SVG, exercices, équations) uniquement là où cela éclaire et aère la lecture — jamais de surcharge artificielle.
- Si une conclusion générale est pertinente pour ce livre, rédige "conclusionDraft" ; sinon laisse-la vide.`;

  const prompt = `Génère le sommaire structuré complet (format JSON strict) de l'ouvrage suivant :
- Titre : ${config.title}
- Sous-titre : ${config.subtitle || ''}
- Catégorie : ${config.bookType} (${config.bookTypeLabel || ''})
- Sujet : ${config.subject}
- Description / Consignes : ${config.description}
- Objectif : ${config.objective}
- Public cible : ${config.targetAudience} (niveau : ${config.readerLevel})
- Langue : ${config.language} ${config.culturalContext ? `· Contexte : ${config.culturalContext}` : ''}
- Style & Ton : ${config.writingStyle} · ${config.tone} · niveau de détail ${config.detailLevel} · vocabulaire ${config.vocabularyLevel}
- Volume cible : environ ${config.targetPages} pages et ${config.targetWords} mots (viser ~${recommendedChapters} chapitres si le mode est automatique)
- Mode de représentations visuelles : ${config.visualMode} (${
    config.visualMode === 'text-only'
      ? 'texte pur, aucun tableau/graphique/figure recommandé'
      : config.visualMode === 'smart-representations'
      ? 'ajouter encadrés, tableaux, graphiques ou schémas SVG uniquement là où cela enrichit réellement le propos'
      : 'enrichissement visuel fort : encadrés structurés, tableaux comparatifs, graphiques de données et schémas vectoriels réguliers'
  })
- Exercices : ${config.includeExercises ? 'Oui' : 'Non'} · Exemples concrets : ${config.includeExamples ? 'Oui' : 'Non'} · Bibliographie : ${config.includeBibliography ? 'Oui' : 'Non'}
${config.specificInstructions ? `- Instructions particulières : ${config.specificInstructions}` : ''}
${manualNote}${refNote}

- Concision structurelle : ${estimatedChapterCount >= 8 ? 'résumés concis (1 à 2 phrases par chapitre/section), 2 à 3 sections essentielles par chapitre et 2 points clés par section afin de garantir un JSON complet sans coupure.' : 'résumés clairs et 2 à 4 sections par chapitre.'}

Réponds en JSON avec exactement cette structure :
{
  "title": "${config.title}",
  "subtitle": "${config.subtitle || ''}",
  "globalSummary": "Résumé éditorial du livre...",
  "objective": "Objectif pédagogique ou narratif...",
  "targetAudience": "${config.targetAudience}",
  "parts": ["Partie 1 — ...", "Partie 2 — ..."],
  "chapters": [
    {
      "id": "ch-1",
      "number": "1",
      "partTitle": "Partie 1 — ...",
      "title": "Titre du chapitre",
      "summary": "Résumé détaillé du chapitre...",
      "objective": "Ce que le lecteur retire de ce chapitre...",
      "targetWords": 1500,
      "estimatedPages": 5,
      "sections": [
        {
          "id": "sec-1-1",
          "title": "Titre de section",
          "summary": "Ce que traite cette section...",
          "keyPoints": ["Point clé 1", "Point clé 2"]
        }
      ],
      "suggestedElements": {
        "callouts": ["objectif", "definition"],
        "tables": 1,
        "charts": 0,
        "figures": 1,
        "exercises": 0,
        "equations": 0
      },
      "sourcesToVerify": ["Référence ou donnée à vérifier si pertinent"]
    }
  ],
  "totalTargetWords": ${config.targetWords},
  "estimatedPages": ${config.targetPages},
  "forewordDraft": "Avant-propos synthétique et engageant (2 à 3 paragraphes)...",
  "conclusionDraft": "Conclusion générale ouvrant la perspective..."
}`;

  const maxOutputTokens = Math.min(16384, Math.max(8192, estimatedChapterCount * 850 + 2500));
  const tier = config.modelTier === 'standard' ? 'standard' : 'economical';

  const res = await provider.generateStructuredJson<Record<string, unknown>>({
    tier,
    thinkingLevel: tier === 'standard' ? 'MEDIUM' : undefined,
    systemInstruction,
    prompt,
    maxOutputTokens,
  });

  const outline = normalizeBookOutline(res.data, config);
  return {
    outline,
    modelId: res.modelId,
    usage: res.usage,
  };
}
