import { describe, expect, it } from 'vitest';
import { BookDesignSchema, BookRequestConfigSchema, EditorialBlockSchema } from '../../features/ai-book-creator/schemas/validation';
import type { BookDesign, BookOutline, BookRequestConfig, GeneratedChapterState } from '../../features/ai-book-creator/types';
import { convertGeneratedBookToBookDocument } from '../../features/ai-book-creator/utils/documentConverter';
import { buildVectorFigureSvgDataUrl } from '../../features/ai-book-creator/utils/vectorFigureSvg';
import { paginateDocument } from '../layout/paginator';
import { createBlankDocument } from '../model/defaults';
import { PAGE_DESIGN_PRESETS, buildPageDesignConfigFromPreset } from '../editorial/pageDesigns';
import { exportDocumentToDocxBlob } from '../export/docxExporter';
import { exportDocumentToEpubBlob } from '../export/epubExporter';
import { exportDocumentToPdfBytes } from '../export/pdfExporter';
import { exportDocumentToPptxBlob } from '../export/pptxExporter';
import { calculateActualCostUsd, estimateBookGenerationCost } from '../../../server/ai/book/costEstimator';
import { generateBookOutline } from '../../../server/ai/book/planner';
import type { AIProvider } from '../../../server/ai/providers/AIProvider';
import {
  createAiBookJob,
  generateJobOutline,
  getCachedJobSnapshots,
  saveJobSnapshotToLocalCache,
} from '../../features/ai-book-creator/services/aiBookApi';
import { deleteJobFromDisk, loadJobFromDisk, saveJobToDisk } from '../../../server/ai/jobs/persistence';
import { restoreJobSnapshot, runNextChapterStep } from '../../../server/ai/jobs/jobManager';
import { createApiApp } from '../../../server/app';

function makeSampleConfig(overrides?: Partial<BookRequestConfig>): BookRequestConfig {
  return {
    title: 'Guide complet de l’écologie urbaine',
    subtitle: 'Concevoir des villes résilientes et vertes',
    author: 'Claire Moreau',
    publisher: 'Éditions Vertes',
    subject: 'Urbanisme durable et biodiversité',
    description: 'Un ouvrage pratique et illustré de schémas vectoriels sur la transition écologique des villes.',
    objective: 'Permettre aux décideurs et citoyens d’appliquer des solutions concrètes.',
    bookType: 'guides-pratiques',
    bookTypeLabel: 'Guide pratique',
    language: 'français',
    culturalContext: 'Francophonie',
    targetAudience: 'Urbanistes, étudiants et citoyens',
    readerLevel: 'Intermédiaire',
    targetPages: 64,
    targetWords: 14000,
    format: 'A5',
    orientation: 'portrait',
    marginsPreset: 'normal',
    density: 'normale',
    outlineMode: 'auto',
    writingStyle: 'pedagogique',
    tone: 'Clair et structuré',
    detailLevel: 'equilibre',
    vocabularyLevel: 'courant',
    includeExamples: true,
    includeExercises: true,
    includeBibliography: true,
    visualMode: 'rich-visual',
    modelTier: 'economical',
    maxBudgetUsd: 2.0,
    ...overrides,
  };
}

function makeSampleDesign(): BookDesign {
  return {
    themeId: 'naturel',
    pageDesignPresetId: 'feuillage-lisere',
    coverLayoutKind: 'sage-notched',
    backCoverLayoutKind: 'parchment-split',
    coverPalette: {
      bgColor: '#14452F',
      primaryColor: '#166534',
      accentColor: '#D4A853',
      textColor: '#F8FAF8',
      fontFamily: 'Cormorant Garamond',
      editionLabel: 'Collection Ville Durable',
      backQuote: '« Réconcilier la cité avec le vivant. »',
      backBlurb: 'Des méthodes éprouvées pour végétaliser et rafraîchir nos quartiers.',
    },
    palette: {
      primary: '#15803D',
      secondary: '#0F766E',
      accent: '#B45309',
      pageBackground: '#FFFFFF',
      surfaceTint: '#F2F9F5',
      text: '#1E293B',
      mutedText: '#64748B',
      border: '#CBD5E1',
      heading: '#14532D',
    },
    typography: {
      bodyFont: 'Lora',
      headingFont: 'Fraunces',
      bodySizePt: 11,
      heading1SizePt: 22,
      lineHeight: 1.48,
    },
    pageRules: {
      format: 'A5',
      orientation: 'portrait',
      margins: { top: 20, right: 18, bottom: 22, left: 20 },
      columns: 1,
    },
    components: {
      chapterOpening: 'editorial',
      quoteStyle: 'left-border',
      calloutStyle: 'accent-left',
      tableStyle: 'pedagogical',
      pageNumberStyle: 'centered-serif',
      separatorStyle: 'line',
    },
    artDirectionNotes: 'Composition claire et naturelle sans images raster.',
  };
}

function makeSampleOutline(): BookOutline {
  return {
    title: 'Guide complet de l’écologie urbaine',
    subtitle: 'Concevoir des villes résilientes et vertes',
    globalSummary: 'Exploration structurée des îlots de fraîcheur, trames vertes et gouvernance locale.',
    objective: 'Fournir une méthode complète étape par étape.',
    targetAudience: 'Urbanistes et citoyens',
    parts: ['Partie I — Fondations'],
    chapters: [
      {
        id: 'ch-1',
        number: '1',
        partTitle: 'Partie I — Fondations',
        title: 'Comprendre les îlots de chaleur urbains',
        summary: 'Analyse physique et spatiale de la surchauffe urbaine.',
        objective: 'Identifier les facteurs d’échauffement.',
        targetWords: 1200,
        estimatedPages: 5,
        sections: [
          {
            id: 'sec-1-1',
            title: 'Bilan radiatif des matériaux',
            summary: 'Albédo et inertie thermique.',
            keyPoints: ['Albédo', 'Évapotranspiration'],
          },
        ],
        suggestedElements: {
          callouts: ['objectif', 'definition'],
          tables: 1,
          charts: 1,
          figures: 1,
          exercises: 1,
          equations: 1,
        },
        sourcesToVerify: [],
      },
      {
        id: 'ch-2',
        number: '2',
        partTitle: 'Partie I — Fondations',
        title: 'Déployer les corridors écologiques',
        summary: 'Planification des continuités végétales et hydrauliques.',
        objective: 'Concevoir un maillage continu.',
        targetWords: 1200,
        estimatedPages: 5,
        sections: [
          {
            id: 'sec-2-1',
            title: 'Trame verte et bleue',
            summary: 'Interconnexion des parcs et noues.',
            keyPoints: ['Perméabilité', 'Essences locales'],
          },
        ],
        suggestedElements: {
          callouts: ['retenir'],
          tables: 0,
          charts: 0,
          figures: 1,
          exercises: 0,
          equations: 0,
        },
        sourcesToVerify: [],
      },
      {
        id: 'ch-3',
        number: '3',
        partTitle: 'Partie I — Fondations',
        title: 'Mesurer l’impact et piloter les projets',
        summary: 'Indicateurs de suivi et évaluation citoyenne.',
        objective: 'Suivre la performance thermique et sociale.',
        targetWords: 1000,
        estimatedPages: 4,
        sections: [
          {
            id: 'sec-3-1',
            title: 'Tableaux de bord locaux',
            summary: 'Suivi saisonnier.',
            keyPoints: ['Capteurs', 'Enquêtes'],
          },
        ],
        suggestedElements: {
          callouts: ['methode'],
          tables: 1,
          charts: 0,
          figures: 0,
          exercises: 0,
          equations: 0,
        },
        sourcesToVerify: [],
      },
    ],
    totalTargetWords: 3400,
    estimatedPages: 18,
    forewordDraft: 'Avant-propos consacré à l’urgence climatique en milieu urbain.',
    conclusionDraft: 'Conclusion ouvrant sur l’action municipale participative.',
  };
}

describe('AI Book Creator — Schemas, SVG Figures, Cost Estimator & BookStudio Conversion', () => {
  it('validates config and design schemas and rejects invalid colors or fonts', () => {
    const validConfig = makeSampleConfig();
    expect(() => BookRequestConfigSchema.parse(validConfig)).not.toThrow();

    const validDesign = makeSampleDesign();
    expect(() => BookDesignSchema.parse(validDesign)).not.toThrow();

    const badDesign = {
      ...validDesign,
      palette: { ...validDesign.palette, primary: 'blue' },
    };
    expect(() => BookDesignSchema.parse(badDesign)).toThrow();

    const badFontDesign = {
      ...validDesign,
      typography: { ...validDesign.typography, bodyFont: 'InexistantFontXYZ' },
    };
    expect(() => BookDesignSchema.parse(badFontDesign)).toThrow();

    expect(() =>
      EditorialBlockSchema.parse({
        type: 'figure',
        figureKind: 'process',
        title: 'Cycle hydrique',
        alt: 'Schéma du cycle de l’eau en ville',
        nodes: [
          { label: 'Infiltration', detail: 'Sols perméables' },
          { label: 'Stockage', detail: 'Noues végétalisées' },
          { label: 'Évapotranspiration', detail: 'Canopée urbaine' },
        ],
      })
    ).not.toThrow();
  });

  it('builds deterministic editable SVG vector figure data URLs for all figure kinds', () => {
    const kinds = [
      'process',
      'cycle',
      'hierarchy',
      'comparison',
      'timeline',
      'concept-map',
      'geometric',
    ] as const;

    const design = makeSampleDesign();
    for (const kind of kinds) {
      const url = buildVectorFigureSvgDataUrl(
        {
          figureKind: kind,
          title: `Schéma ${kind}`,
          nodes: [
            { label: 'Étape A', detail: 'Observation' },
            { label: 'Étape B', detail: 'Action' },
            { label: 'Étape C', detail: 'Mesure' },
          ],
        },
        design
      );
      expect(url.startsWith('data:image/svg+xml;utf8,')).toBe(true);
      expect(decodeURIComponent(url)).toContain('<svg');
      expect(decodeURIComponent(url)).toContain('Étape A');
    }
  });

  it('estimates pre-generation cost with zero raster image fees and calculates exact token costs', () => {
    const config = makeSampleConfig();
    const outline = makeSampleOutline();
    const estimate = estimateBookGenerationCost(config, outline);

    expect(estimate.imageCostUsd).toBe(0);
    expect(estimate.chapterCount).toBe(3);
    expect(estimate.totalEstimatedCostUsd).toBeGreaterThan(0);
    expect(estimate.exceedsBudget).toBe(false);

    const actualCost = calculateActualCostUsd(estimate.modelId, 100_000, 50_000);
    expect(actualCost).toBeGreaterThan(0);
  });

  it('persists and reloads jobs atomically from disk', async () => {
    const config = makeSampleConfig();
    const job = {
      id: `job_test_${Date.now()}`,
      clientId: 'cli_test_unit',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'paused' as const,
      config,
      outline: makeSampleOutline(),
      design: makeSampleDesign(),
      chapters: [],
      bibliography: [],
      glossary: [],
      currentChapterId: null,
      lastError: null,
      budgetConfirmed: false,
      costEstimate: estimateBookGenerationCost(config, makeSampleOutline()),
      usageHistory: [],
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCostUsd: 0,
      totalWordsGenerated: 0,
      representationsCount: { tables: 0, callouts: 0, charts: 0, figures: 0, equations: 0 },
    };

    await saveJobToDisk(job);
    const loaded = await loadJobFromDisk(job.id);
    expect(loaded).not.toBeNull();
    expect(loaded!.id).toBe(job.id);
    expect(loaded!.outline?.title).toBe(config.title);
    const deleted = await deleteJobFromDisk(job.id);
    expect(deleted).toBe(true);
  });

  it('converts generated book with typographic cover, callouts, tables, charts, SVG figures and equations into editable BookDocument and exports cleanly', async () => {
    const config = makeSampleConfig();
    const outline = makeSampleOutline();
    const design = makeSampleDesign();

    const chapters: GeneratedChapterState[] = [
      {
        chapterId: 'ch-1',
        number: '1',
        partTitle: 'Partie I — Fondations',
        title: 'Comprendre les îlots de chaleur urbains',
        status: 'completed',
        wordCount: 180,
        summaryForContinuity: 'Les matériaux sombres accumulent la chaleur.',
        factCheckNotes: [],
        attempts: 1,
        updatedAt: new Date().toISOString(),
        blocks: [
          { type: 'heading', level: 2, content: 'Bilan radiatif des matériaux' },
          {
            type: 'paragraph',
            content:
              'L’albédo des revêtements urbains conditionne directement la température de surface lors des épisodes caniculaires estivaux.',
          },
          {
            type: 'callout',
            variant: 'definition',
            title: 'Albédo urbain',
            content: 'Fraction du rayonnement solaire réfléchie par une surface.',
            layoutVariant: 'standard',
          },
          {
            type: 'table',
            caption: 'Albédo comparé de quelques matériaux',
            headers: ['Surface', 'Albédo moyen', 'Effet thermique'],
            rows: [
              ['Asphalte neuf', '0,08', 'Très chaud'],
              ['Pelouse arborée', '0,25', 'Frais'],
            ],
          },
          {
            type: 'equation',
            latex: '\\Delta T = \\alpha \\cdot I_{sol} - E_{evap}',
            caption: 'Bilan thermique simplifié',
          },
          {
            type: 'chart',
            chartType: 'column',
            title: 'Température moyenne selon le couvert végétal',
            labels: ['Béton', 'Mixte', 'Parc'],
            series: [{ name: '°C à 15h', values: [42, 34, 27] }],
          },
          {
            type: 'figure',
            figureKind: 'process',
            title: 'Chaîne de rafraîchissement urbain',
            alt: 'Processus de désimperméabilisation et plantation',
            nodes: [
              { label: 'Désimperméabiliser', detail: 'Ouvrir les sols' },
              { label: 'Infiltrer', detail: 'Retenir les pluies' },
              { label: 'Végétaliser', detail: 'Créer de l’ombre' },
            ],
          },
        ],
      },
      {
        chapterId: 'ch-2',
        number: '2',
        partTitle: 'Partie I — Fondations',
        title: 'Déployer les corridors écologiques',
        status: 'completed',
        wordCount: 90,
        summaryForContinuity: 'Les corridors connectent la biodiversité.',
        factCheckNotes: [],
        attempts: 1,
        updatedAt: new Date().toISOString(),
        blocks: [
          { type: 'heading', level: 2, content: 'Trame verte et bleue' },
          {
            type: 'paragraph',
            content: 'Relier les espaces boisés permet à la faune et à la fraîcheur de circuler librement.',
          },
        ],
      },
      {
        chapterId: 'ch-3',
        number: '3',
        partTitle: 'Partie I — Fondations',
        title: 'Mesurer l’impact et piloter les projets',
        status: 'completed',
        wordCount: 80,
        summaryForContinuity: 'Le suivi par indicateurs consolide les acquis.',
        factCheckNotes: [],
        attempts: 1,
        updatedAt: new Date().toISOString(),
        blocks: [
          { type: 'heading', level: 2, content: 'Tableaux de bord locaux' },
          {
            type: 'paragraph',
            content: 'Un suivi annuel valide l’efficacité thermique des aménagements.',
          },
        ],
      },
    ];

    const doc = convertGeneratedBookToBookDocument({
      config,
      outline,
      design,
      chapters,
      bibliography: [
        {
          key: 'ADEME2022',
          author: 'ADEME',
          title: 'Rafraîchir les villes : des solutions fondées sur la nature',
          year: '2022',
          publisher: 'ADEME Éditions',
        },
      ],
      glossary: [{ term: 'Albédo', definition: 'Pouvoir réfléchissant d’une surface.' }],
    });

    // Vérifier couverture typographique sans image raster
    expect(doc.cover.enabled).toBe(true);
    expect(doc.cover.coverImageSrc).toBeUndefined();
    expect(doc.cover.layoutKind).toBe('sage-notched');

    // Vérifier structure éditoriale native BookStudio
    expect(doc.chapters.length).toBeGreaterThanOrEqual(4); // Avant-propos + 3 chapitres (+ biblio/glossaire)
    expect(doc.bookStructure?.toc.enabled).toBe(true);
    expect(doc.bookStructure?.foreword.enabled).toBe(true);
    expect(doc.bibliography.length).toBe(1);
    expect(doc.glossary.length).toBe(1);
    expect(doc.elements.some((el) => el.type === 'chart')).toBe(true);
    expect(doc.flow.some((b) => b.type === 'image-inline')).toBe(true);
    expect(doc.flow.some((b) => b.type === 'table')).toBe(true);
    expect(doc.flow.some((b) => b.type === 'callout')).toBe(true);
    expect(doc.flow.some((b) => b.type === 'equation')).toBe(true);

    // Vérifier la pagination complète dans BookStudio
    const layout = paginateDocument(doc);
    expect(layout.pages.length).toBeGreaterThanOrEqual(4);

    // Vérifier que les exportateurs existants produisent des fichiers valides
    const pdfBytes = await exportDocumentToPdfBytes(doc);
    expect(pdfBytes.byteLength).toBeGreaterThan(500);

    const docxBlob = await exportDocumentToDocxBlob(doc);
    expect(docxBlob.size).toBeGreaterThan(500);

    const epubBlob = await exportDocumentToEpubBlob(doc);
    expect(epubBlob.size).toBeGreaterThan(500);

    const pptxBlob = await exportDocumentToPptxBlob(doc);
    expect(pptxBlob.size).toBeGreaterThan(500);
  }, 25000);

  it('restores job snapshots across serverless cold starts and serves API /status + /sync + /next-chapter', async () => {
    const config = makeSampleConfig();
    const outline = makeSampleOutline();
    const design = makeSampleDesign();
    const jobId = `job_sync_${Date.now()}`;

    const snapshot = {
      id: jobId,
      clientId: 'cli_other_ignored',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'running' as const,
      config,
      outline,
      design,
      chapters: outline.chapters.map((c) => ({
        chapterId: c.id,
        number: c.number,
        title: c.title,
        partTitle: c.partTitle,
        status: 'completed' as const,
        blocks: [{ type: 'paragraph' as const, content: 'Contenu déjà rédigé pour ce chapitre.' }],
        wordCount: 7,
        summaryForContinuity: 'Résumé',
        factCheckNotes: [],
        attempts: 1,
        updatedAt: new Date().toISOString(),
      })),
      bibliography: [],
      glossary: [],
      currentChapterId: null,
      lastError: null,
      budgetConfirmed: true,
      costEstimate: estimateBookGenerationCost(config, outline),
      usageHistory: [],
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCostUsd: 0,
      totalWordsGenerated: 21,
      representationsCount: { tables: 0, callouts: 0, charts: 0, figures: 0, equations: 0 },
    };

    const restored = await restoreJobSnapshot('cli_vercel_test', snapshot);
    expect(restored.clientId).toBe('cli_vercel_test');
    expect(restored.chapters.length).toBe(3);

    // Exécuter runNextChapterStep quand tous les chapitres sont déjà terminés -> passe à completed
    const completed = await runNextChapterStep('cli_vercel_test', jobId);
    expect(completed.status).toBe('completed');

    // Tester l'app Express pure (/server/app.ts) sans Vite
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    const app = await createApiApp();
    const server = await new Promise<import('node:http').Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const addr = server.address() as import('node:net').AddressInfo;
      const base = `http://127.0.0.1:${addr.port}`;

      const statusRes = await fetch(`${base}/api/ai-book/status`, {
        headers: { 'x-bs-client-id': 'cli_vercel_test' },
      });
      expect(statusRes.status).toBe(200);
      const statusJson = (await statusRes.json()) as { serverless: boolean; clientId: string };
      expect(statusJson.serverless).toBe(true);
      expect(statusJson.clientId).toBe('cli_vercel_test');

      const syncRes = await fetch(`${base}/api/ai-book/jobs/${jobId}/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-bs-client-id': 'cli_vercel_test',
        },
        body: JSON.stringify({ job: snapshot }),
      });
      expect(syncRes.status).toBe(200);

      const nextRes = await fetch(`${base}/api/ai-book/jobs/${jobId}/next-chapter`, {
        method: 'POST',
        headers: { 'x-bs-client-id': 'cli_vercel_test' },
      });
      expect(nextRes.status).toBe(200);
      const nextJson = (await nextRes.json()) as { job: { status: string } };
      expect(nextJson.job.status).toBe('completed');
    } finally {
      server.close();
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      await deleteJobFromDisk(jobId);
    }
  });

  it('wraps SVG vector diagram labels/details without mid-sentence truncation and scales SVG height dynamically', () => {
    const design = makeSampleDesign();
    const longNodes = [
      {
        label: '1. Relief et Climat',
        detail: 'Diversité des écosystèmes (déserts, forêts, savanes humides)',
      },
      {
        label: '2. Contraintes et Opportunités',
        detail: "Accès à l'eau, fertilité des sols, présence de ressources stratégiques",
      },
      {
        label: '3. Adaptations Humaines',
        detail: "Pratique du pastoralisme, de l'agriculture irriguée et des échanges",
      },
      {
        label: '4. Structures Sociopolitiques',
        detail: 'Émergence de routes commerciales et de pôles urbains structurants',
      },
    ];

    const kinds = ['process', 'timeline', 'comparison', 'hierarchy', 'cycle', 'concept-map'] as const;
    for (const kind of kinds) {
      const url = buildVectorFigureSvgDataUrl(
        {
          figureKind: kind,
          title: 'Interaction entre relief, climat et peuplement durable',
          nodes: longNodes,
        },
        design
      );
      const svg = decodeURIComponent(url.replace(/^data:image\/svg\+xml;utf8,/, ''));
      const plainSvgText = svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      expect(plainSvgText).toContain('Contraintes');
      expect(plainSvgText).toContain("Accès à l'eau, fertilité des sols, présence de ressources stratégiques".replace(/'/g, '&#39;'));
      expect(plainSvgText).toContain('échanges');
      if (kind !== 'comparison') {
        expect(plainSvgText).toContain('structurants');
      }
      expect(svg).not.toContain('présence de…');
    }

    const shortUrl = buildVectorFigureSvgDataUrl(
      {
        figureKind: 'process',
        title: 'Schéma compact',
        nodes: [
          { label: 'Étape A', detail: 'Court' },
          { label: 'Étape B', detail: 'Court' },
        ],
      },
      design
    );
    const tallUrl = buildVectorFigureSvgDataUrl(
      {
        figureKind: 'process',
        title: 'Schéma détaillé',
        nodes: longNodes,
      },
      design
    );
    const shortSvg = decodeURIComponent(shortUrl.replace(/^data:image\/svg\+xml;utf8,/, ''));
    const tallSvg = decodeURIComponent(tallUrl.replace(/^data:image\/svg\+xml;utf8,/, ''));
    const shortH = Number(shortSvg.match(/\bheight="(\d+)"/)?.[1] ?? 0);
    const tallH = Number(tallSvg.match(/\bheight="(\d+)"/)?.[1] ?? 0);
    expect(tallH).toBeGreaterThan(shortH);
  });

  it('extracts SVG aspect ratio during pagination and protects header/footer bands under tight margins', () => {
    const design = makeSampleDesign();
    const tallSvgUrl = buildVectorFigureSvgDataUrl(
      {
        figureKind: 'cycle',
        title: 'Cycle hydrologique urbain et résilience climatique',
        nodes: [
          { label: 'Évapotranspiration', detail: 'Végétation urbaine et canopée' },
          { label: 'Infiltration lente', detail: 'Noues végétalisées et sols perméables' },
          { label: 'Stockage local', detail: 'Bassins de rétention intégrés' },
          { label: 'Réutilisation', detail: 'Arrosage et rafraîchissement des rues' },
        ],
      },
      design
    );

    const doc = createBlankDocument('Test Pagination Sécurisée');
    doc.sections[0].margins = { top: 4, bottom: 4, inner: 14, outer: 14, gutter: 0 };
    doc.sections[0].pageDesign = buildPageDesignConfigFromPreset(PAGE_DESIGN_PRESETS[0]);
    doc.flow = [
      {
        id: 'b-callout',
        sectionId: doc.sections[0].id,
        type: 'callout',
        styleId: 'body',
        runs: [{ text: 'Analyse approfondie des impacts territoriaux.' }],
        callout: {
          title: 'Objectif du chapitre',
          variant: 'objectif',
          stylePreset: 'accent-left',
          layoutVariant: 'numbered-steps',
          zones: [
            { id: 'z1', label: 'Cap 1', content: "Mesurer l'impact des télécommunications et des corridors commerciaux." },
            { id: 'z2', label: 'Cap 2', content: 'Comparer les dynamiques démographiques des grandes métropoles.' },
          ],
        },
      },
      {
        id: 'b-fig',
        sectionId: doc.sections[0].id,
        type: 'image-inline',
        styleId: 'body',
        runs: [],
        image: { src: tallSvgUrl, alt: 'Cycle', widthPct: 92, frame: 'none', caption: 'Cycle hydrologique' },
      },
      ...Array.from({ length: 18 }, (_, i) => ({
        id: `b-p-${i}`,
        sectionId: doc.sections[0].id,
        type: 'paragraph' as const,
        styleId: 'body',
        runs: [
          {
            text: `Paragraphe ${i + 1} : L'aménagement durable des territoires requiert une planification rigoureuse des infrastructures vertes, des corridors écologiques et des réseaux hydrauliques pour éviter la surchauffe urbaine.`,
          },
        ],
      })),
    ];

    const layout = paginateDocument(doc);
    expect(layout.pages.length).toBeGreaterThanOrEqual(2);

    const figSlice = layout.pages.flatMap((p) => p.flowSlices).find((s) => s.block.id === 'b-fig');
    expect(figSlice).toBeDefined();
    expect(figSlice!.heightMm).toBeGreaterThan(55);

    for (const page of layout.pages) {
      for (const slice of page.flowSlices) {
        expect(slice.yMm).toBeGreaterThanOrEqual(16);
        expect(slice.yMm + slice.heightMm).toBeLessThanOrEqual(page.heightMm - 16 + 0.01);
      }
    }
  });

  it('scales maxOutputTokens dynamically for 12-chapter manual outlines and guards against malformed API/cache payloads', async () => {
    const manualOutlineText = Array.from(
      { length: 12 },
      (_, idx) => `${idx + 1}. Chapitre ${idx + 1} — Maîtriser l'étape ${idx + 1}`
    ).join('\n');
    const config = makeSampleConfig({
      targetPages: 130,
      targetWords: 28000,
      outlineMode: 'manual',
      manualOutlineText,
    });

    let capturedMaxTokens = 0;
    const mockProvider: AIProvider = {
      name: 'mock',
      getStatus: () => ({
        provider: 'mock',
        configured: true,
        defaultEconomicalModel: 'mock-eco',
        defaultStandardModel: 'mock-std',
        message: 'ok',
      }),
      generateStructuredJson: async (req) => {
        capturedMaxTokens = req.maxOutputTokens ?? 0;
        return {
          provider: 'mock',
          modelId: 'mock-eco',
          rawText: '{}',
          usage: { inputTokens: 100, outputTokens: 200, totalTokens: 300, imageCalls: 0, searchCalls: 0 },
          data: {
            title: config.title,
            chapters: Array.from({ length: 12 }, (_, idx) => ({
              id: `ch-${idx + 1}`,
              number: String(idx + 1),
              title: `Chapitre ${idx + 1}`,
              summary: 'Résumé concis du chapitre.',
              objective: 'Objectif clair.',
              targetWords: 2200,
              estimatedPages: 10,
            })),
          } as never,
        };
      },
    };

    const planned = await generateBookOutline({ provider: mockProvider, config });
    expect(capturedMaxTokens).toBeGreaterThanOrEqual(12000);
    expect(planned.outline.chapters).toHaveLength(12);

    // Cache résilient face aux entrées invalides
    saveJobSnapshotToLocalCache(undefined);
    window.localStorage.setItem('bs_ai_book_jobs_cache_v1', JSON.stringify({ bad: null, empty: {} }));
    expect(getCachedJobSnapshots()).toEqual([]);

    // Réponse 200 HTML ou JSON sans champ "job" -> message clair sans "Cannot read properties of undefined (reading 'id')"
    const prevFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async () =>
        new Response('<html><body>Proxy error</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        })) as typeof fetch;

      await expect(createAiBookJob(config)).rejects.toThrow(/Réponse inattendue du serveur/i);

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;

      await expect(generateJobOutline('job_test_missing')).rejects.toThrow(/tâche de génération est absente/i);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});


