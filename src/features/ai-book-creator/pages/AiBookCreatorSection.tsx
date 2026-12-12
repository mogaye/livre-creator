import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { BookDocument, ProjectCategory } from '../../../core/model/types.ts';
import { PROJECT_CATEGORIES } from '../../../core/templates/templates.ts';
import { useBookStudio } from '../../../state/useBookStudio.tsx';
import { ArtDirectionPanel } from '../components/ArtDirectionPanel.tsx';
import { BookReviewPanel } from '../components/BookReviewPanel.tsx';
import { GenerationProgressPanel } from '../components/GenerationProgressPanel.tsx';
import { OutlineEditorPanel } from '../components/OutlineEditorPanel.tsx';
import {
  cancelJobGeneration,
  confirmJobBudgetAndStart,
  createAiBookJob,
  deleteAiBookJob,
  estimateAiBookCost,
  fetchAiBookStatus,
  generateJobDesign,
  generateJobOutline,
  getAiBookJob,
  getSavedActiveJobId,
  listAiBookJobs,
  pauseJobGeneration,
  regenerateJobChapter,
  resumeJobGeneration,
  runNextJobChapter,
  saveJobDesign,
  saveJobOutline,
  type ServerAiStatusResponse,
  setSavedActiveJobId,
  startJobGeneration,
  updateAiBookJobConfig,
  updateJobChapterManual,
} from '../services/aiBookApi.ts';
import type {
  BookDesign,
  BookOutline,
  BookRequestConfig,
  CostEstimate,
  EditorialBlock,
  GenerationJobState,
  WritingStyleKind,
} from '../types/index.ts';

type StudioStep = 'config' | 'outline' | 'design' | 'generate' | 'review';

const STEP_ITEMS: { id: StudioStep; label: string }[] = [
  { id: 'config', label: '1. Consignes & Paramètres' },
  { id: 'outline', label: '2. Sommaire' },
  { id: 'design', label: '3. Design & Aperçu' },
  { id: 'generate', label: '4. Rédaction progressive' },
  { id: 'review', label: '5. Révision & Éditeur' },
];

const DEFAULT_CONFIG: BookRequestConfig = {
  title: '',
  subtitle: '',
  author: '',
  publisher: 'Éditions BookStudio',
  subject: '',
  description: '',
  objective: 'Transmettre une compréhension claire, structurée et directement applicable du sujet.',
  bookType: 'guides-pratiques',
  bookTypeLabel: 'Guide pratique',
  language: 'français',
  culturalContext: '',
  targetAudience: 'Lecteurs curieux et praticiens',
  readerLevel: 'Intermédiaire',
  targetPages: 60,
  targetWords: 12000,
  format: 'A5',
  orientation: 'portrait',
  marginsPreset: 'normal',
  density: 'normale',
  outlineMode: 'auto',
  manualOutlineText: '',
  writingStyle: 'pedagogique',
  tone: 'Clair, rigoureux et engageant',
  detailLevel: 'equilibre',
  vocabularyLevel: 'courant',
  includeExamples: true,
  includeExercises: false,
  includeBibliography: true,
  specificInstructions: '',
  referenceText: '',
  visualMode: 'smart-representations',
  modelTier: 'economical',
  maxBudgetUsd: 1.5,
};

function parsePastedBriefIntoPatch(text: string): Partial<BookRequestConfig> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const patch: Partial<BookRequestConfig> = {
    description: text.trim().slice(0, 11500),
  };
  if (lines.length > 0 && lines[0].length <= 110) {
    const cleanTitle = lines[0].replace(/^#+\s*/, '').replace(/^Titre\s*:\s*/i, '').trim();
    if (cleanTitle.length >= 3) {
      patch.title = cleanTitle;
      patch.subject = cleanTitle;
    }
  }
  const pagesMatch = text.match(/(\d{1,3})\s*pages?/i);
  if (pagesMatch) {
    const p = Math.max(4, Math.min(400, Number(pagesMatch[1])));
    patch.targetPages = p;
    patch.targetWords = p * 220;
  }
  return patch;
}

interface Props {
  onBack: () => void;
}

export const AiBookCreatorSection: React.FC<Props> = ({ onBack }) => {
  const { createNewProject, showToast } = useBookStudio();

  const [step, setStep] = useState<StudioStep>('config');
  const [config, setConfig] = useState<BookRequestConfig>(DEFAULT_CONFIG);
  const [pastedRaw, setPastedRaw] = useState('');
  const [serverStatus, setServerStatus] = useState<ServerAiStatusResponse | null>(null);
  const [estimate, setEstimate] = useState<CostEstimate | null>(null);
  const [jobsList, setJobsList] = useState<GenerationJobState[]>([]);
  const [activeJob, setActiveJob] = useState<GenerationJobState | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const serverlessAbortRef = useRef<{ pause: boolean; cancel: boolean }>({ pause: false, cancel: false });
  const serverlessRunningJobRef = useRef<string | null>(null);

  const refreshStatusAndJobs = useCallback(async () => {
    const [statusResult, jobsResult] = await Promise.allSettled([
      fetchAiBookStatus(),
      listAiBookJobs(),
    ]);
    if (statusResult.status === 'fulfilled') {
      setServerStatus(statusResult.value);
    }
    if (jobsResult.status === 'fulfilled') {
      const jobs = jobsResult.value;
      setJobsList(jobs);
      const savedId = getSavedActiveJobId();
      if (savedId) {
        const match = jobs.find((j) => j && j.id === savedId);
        if (match?.id) {
          setActiveJob(match);
          setConfig(match.config);
        }
      }
    }
  }, []);

  useEffect(() => {
    void refreshStatusAndJobs();
  }, [refreshStatusAndJobs]);

  // Estimation en temps réel quand les champs clés changent
  useEffect(() => {
    if (config.title.trim().length < 2 || config.description.trim().length < 10) return;
    const t = window.setTimeout(() => {
      void estimateAiBookCost(config, activeJob?.outline ?? null)
        .then(setEstimate)
        .catch(() => {});
    }, 350);
    return () => window.clearTimeout(t);
  }, [config, activeJob?.outline]);

  // Polling automatique pendant planification / design / rédaction (hors boucle serverless dédiée)
  useEffect(() => {
    if (!activeJob?.id) return;
    if (serverStatus?.serverless && serverlessRunningJobRef.current === activeJob.id) return;
    const pollingStatuses = new Set(['planning', 'designing', 'running']);
    if (!pollingStatuses.has(activeJob.status)) return;

    const timer = window.setInterval(() => {
      void getAiBookJob(activeJob.id)
        .then((fresh) => {
          if (!fresh?.id) return;
          setActiveJob(fresh);
          if (fresh.status === 'completed') {
            showToast(`Livre « ${fresh.outline?.title || fresh.config.title} » généré avec succès !`);
            setStep('review');
          }
        })
        .catch(() => {});
    }, 1600);

    return () => window.clearInterval(timer);
  }, [activeJob, serverStatus?.serverless, showToast]);

  const updateField = <K extends keyof BookRequestConfig>(key: K, value: BookRequestConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const applyPastedBrief = () => {
    if (!pastedRaw.trim()) return;
    const patch = parsePastedBriefIntoPatch(pastedRaw);
    setConfig((prev) => ({
      ...prev,
      ...patch,
      subject: prev.subject || patch.subject || '',
    }));
    showToast('Consignes appliquées au formulaire éditorial.');
  };

  const ensureValidConfig = (): string | null => {
    if (config.title.trim().length < 2) return 'Indiquez un titre pour votre livre (au moins 2 caractères).';
    if (config.subject.trim().length < 2) return 'Précisez le sujet principal du livre.';
    if (config.description.trim().length < 10) return 'Décrivez le contenu attendu ou collez vos consignes (au moins 10 caractères).';
    return null;
  };

  const ensureJobExists = async (): Promise<GenerationJobState> => {
    const err = ensureValidConfig();
    if (err) {
      throw new Error(err);
    }
    if (activeJob?.id) {
      try {
        const updated = await updateAiBookJobConfig(activeJob.id, config);
        if (updated?.id) {
          setActiveJob(updated);
          return updated;
        }
      } catch (updateErr) {
        if (activeJob.outline || activeJob.chapters.length > 0) {
          throw updateErr;
        }
      }
    }
    const created = await createAiBookJob(config);
    if (!created?.id) {
      throw new Error('Impossible de créer la tâche de génération.');
    }
    setActiveJob(created);
    setJobsList((prev) => [created, ...prev.filter((j) => j && j.id !== created.id)]);
    return created;
  };

  const handleGenerateOutline = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const job = await ensureJobExists();
      if (!job?.id) {
        throw new Error('Identifiant de tâche indisponible.');
      }
      setStep('outline');
      const planned = await generateJobOutline(job.id);
      if (!planned?.id) {
        throw new Error('Le serveur n’a pas renvoyé le sommaire généré.');
      }
      setActiveJob(planned);
      setJobsList((prev) => [planned, ...prev.filter((j) => j && j.id !== planned.id)]);
      void refreshStatusAndJobs();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de générer le sommaire.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOutline = async (outline: BookOutline) => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await saveJobOutline(activeJob.id, outline);
      setActiveJob(updated);
      showToast('Sommaire enregistré.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de sauvegarde du sommaire.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateDesign = async () => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const designed = await generateJobDesign(activeJob.id);
      setActiveJob(designed);
      setStep('design');
      void refreshStatusAndJobs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de générer la direction artistique.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDesign = async (design: BookDesign) => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await saveJobDesign(activeJob.id, design);
      setActiveJob(updated);
      showToast('Direction artistique enregistrée.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de sauvegarde du style.');
    } finally {
      setBusy(false);
    }
  };

  const runServerlessChapterLoop = useCallback(
    async (initialJob: GenerationJobState) => {
      if (initialJob.status !== 'running') return;
      if (serverlessRunningJobRef.current === initialJob.id) return;

      serverlessRunningJobRef.current = initialJob.id;
      serverlessAbortRef.current = { pause: false, cancel: false };

      let current = initialJob;
      try {
        while (current.status === 'running') {
          if (serverlessAbortRef.current.pause || serverlessAbortRef.current.cancel) {
            break;
          }

          const nextPending = current.chapters.find((c) => c.status === 'pending');
          if (nextPending) {
            setActiveJob({
              ...current,
              currentChapterId: nextPending.chapterId,
              chapters: current.chapters.map((c) =>
                c.chapterId === nextPending.chapterId ? { ...c, status: 'generating' } : c
              ),
            });
          }

          const updated = await runNextJobChapter(current.id);
          if (!updated?.id) {
            throw new Error('Réponse serveur incomplète lors de la rédaction du chapitre.');
          }
          setActiveJob(updated);
          setJobsList((prev) => [updated, ...prev.filter((j) => j && j.id !== updated.id)]);

          if (updated.status === 'completed') {
            showToast(`Livre « ${updated.outline?.title || updated.config.title} » généré avec succès !`);
            setStep('review');
            break;
          }

          if (updated.status !== 'running') {
            break;
          }

          current = updated;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erreur lors de la rédaction d’un chapitre.';
        setErrorMsg(msg);
      } finally {
        serverlessRunningJobRef.current = null;
      }
    },
    [showToast]
  );

  const handleStartGeneration = async () => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const started = await startJobGeneration(activeJob.id);
      setActiveJob(started);
      setStep('generate');
      if (serverStatus?.serverless && started.status === 'running') {
        void runServerlessChapterLoop(started);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur au démarrage de la génération.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmBudget = async () => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const resumed = await confirmJobBudgetAndStart(activeJob.id);
      setActiveJob(resumed);
      if (serverStatus?.serverless && resumed.status === 'running') {
        void runServerlessChapterLoop(resumed);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de confirmation.');
    } finally {
      setBusy(false);
    }
  };

  const handlePause = async () => {
    if (!activeJob) return;
    serverlessAbortRef.current.pause = true;
    setBusy(true);
    try {
      const paused = await pauseJobGeneration(activeJob.id);
      setActiveJob(paused);
    } finally {
      setBusy(false);
    }
  };

  const handleResume = async () => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const resumed = await resumeJobGeneration(activeJob.id);
      setActiveJob(resumed);
      if (serverStatus?.serverless && resumed.status === 'running') {
        void runServerlessChapterLoop(resumed);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de reprendre la génération.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!activeJob) return;
    serverlessAbortRef.current.cancel = true;
    setBusy(true);
    try {
      const cancelled = await cancelJobGeneration(activeJob.id);
      setActiveJob(cancelled);
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateChapter = async (chapterId: string, guidance?: string) => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await regenerateJobChapter(activeJob.id, chapterId, guidance);
      setActiveJob(updated);
      showToast('Chapitre régénéré.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la régénération du chapitre.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveChapterManual = async (
    chapterId: string,
    payload: { title?: string; blocks: EditorialBlock[] }
  ) => {
    if (!activeJob) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await updateJobChapterManual(activeJob.id, chapterId, payload);
      setActiveJob(updated);
      showToast('Chapitre mis à jour.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de mise à jour.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenInEditor = async (doc: BookDocument) => {
    await createNewProject(doc);
    showToast(`Ouvrage « ${doc.title} » ouvert dans BookStudio !`);
  };

  const selectSavedJob = (job: GenerationJobState) => {
    if (!job?.id) return;
    setActiveJob(job);
    setConfig(job.config);
    setSavedActiveJobId(job.id);
    if (job.status === 'completed') setStep('review');
    else if (job.status === 'running' || job.status === 'paused' || job.status === 'awaiting-budget-confirmation')
      setStep('generate');
    else if (job.design) setStep('design');
    else if (job.outline) setStep('outline');
    else setStep('config');
  };

  const handleStartFresh = () => {
    setActiveJob(null);
    setSavedActiveJobId(null);
    setConfig(DEFAULT_CONFIG);
    setPastedRaw('');
    setErrorMsg(null);
    setStep('config');
  };

  const activeEstimate = useMemo(
    () => activeJob?.costEstimate ?? estimate,
    [activeJob?.costEstimate, estimate]
  );

  return (
    <section
      data-testid="ai-book-creator-section"
      aria-label="Momo — Rédacteur éditorial IA"
      className="max-w-[1280px] mx-auto space-y-6 pb-14"
    >
      {/* Barre supérieure Liquid Glass Momo */}
      <div className="bs-momo-glass-glow rounded-[26px] p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 min-w-0">
          <div className="flex items-center justify-between gap-3 sm:contents">
            <button
              type="button"
              onClick={onBack}
              className="h-9 px-4 rounded-full bs-momo-btn text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Accueil
            </button>
            {serverStatus && (
              <div className="sm:hidden text-xs text-[var(--bs-muted)] font-editorial-mono flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-[var(--bs-text)]">
                  {serverStatus.provider.configured ? 'Gemini prêt' : 'Clé à configurer'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {serverStatus.quota.requestsToday}/{serverStatus.quota.dailyRequestLimit} req/j
                </span>
              </div>
            )}
          </div>

          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div
              aria-hidden="true"
              className="w-11 h-11 rounded-full bs-momo-orb flex items-center justify-center shrink-0"
            >
              <Sparkles className="w-5 h-5 text-indigo-600 dark:text-cyan-300" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h1
                  style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
                  className="text-xl sm:text-2xl font-bold tracking-tight text-balance"
                >
                  Momo
                </h1>
                <span className="text-xs font-medium text-[var(--bs-muted)] whitespace-nowrap">
                  Rédacteur éditorial IA
                </span>
              </div>
              <p className="text-xs text-[var(--bs-muted)] mt-0.5 max-w-2xl leading-relaxed">
                Concevez un livre complet (couverture typographique, sommaire, chapitres, tableaux, graphiques et figures) entièrement modifiable dans BookStudio.
              </p>
            </div>
          </div>
        </div>

        {(serverStatus || activeJob) && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {serverStatus && (
              <div className="hidden sm:flex text-xs text-[var(--bs-muted)] font-editorial-mono items-center gap-2 whitespace-nowrap">
                <span className="font-semibold text-[var(--bs-text)]">
                  {serverStatus.provider.configured ? 'Gemini prêt' : 'Clé à configurer'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {serverStatus.quota.requestsToday}/{serverStatus.quota.dailyRequestLimit} req/j
                </span>
              </div>
            )}
            {activeJob && (
              <button
                type="button"
                onClick={handleStartFresh}
                className="h-9 px-4 rounded-full bs-momo-secondary text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Nouveau projet IA
              </button>
            )}
          </div>
        )}
      </div>

      {serverStatus && !serverStatus.provider.configured && (
        <div className="bs-momo-glass rounded-2xl border-amber-300/80 dark:border-amber-500/40 p-4 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Configuration serveur requise : </span>
            {serverStatus.provider.message} Vous pouvez déjà préparer votre brief, votre sommaire manuel ou vos estimations de coût ; la clé reste exclusivement côté serveur.
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="bs-momo-glass rounded-2xl border-rose-300/80 dark:border-rose-500/40 p-4 flex items-center justify-between gap-3 text-xs text-rose-900 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold underline whitespace-nowrap shrink-0">
            Fermer
          </button>
        </div>
      )}

      {/* Navigation des 5 étapes — barre segmentée Liquid Glass */}
      <nav
        aria-label="Étapes de création du livre IA"
        className="bs-momo-glass rounded-[22px] p-1.5 flex overflow-x-auto bs-no-scrollbar sm:grid sm:grid-cols-5 gap-1.5"
      >
        {STEP_ITEMS.map((item) => {
          const isCurrent = step === item.id;
          const disabled =
            (item.id === 'design' && !activeJob?.outline) ||
            (item.id === 'generate' && (!activeJob?.outline || !activeJob?.design)) ||
            (item.id === 'review' &&
              (!activeJob || !activeJob.chapters.some((c) => c.status === 'completed')));
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => setStep(item.id)}
              className={`h-10 px-3.5 sm:px-3 rounded-2xl text-xs font-semibold transition flex items-center justify-center whitespace-nowrap shrink-0 sm:shrink sm:min-w-0 disabled:opacity-45 ${
                isCurrent
                  ? 'bs-momo-primary'
                  : 'text-[var(--bs-text)] hover:bg-white/55 dark:hover:bg-white/10'
              }`}
            >
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ÉTAPE 1 : BRIEF & CONFIGURATION */}
      {step === 'config' && (
        <div className="space-y-6">
          {/* Zone de collage rapide — pleine largeur alignée */}
          <div className="bs-momo-glass-glow rounded-[24px] p-5 sm:p-6 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
                  className="text-base font-bold tracking-tight"
                >
                  Coller vos consignes ou votre cahier des charges
                </h2>
                <p className="text-xs text-[var(--bs-muted)] mt-0.5">
                  Collez un texte libre, un brief éditorial ou des notes brutes pour pré-remplir la demande.
                </p>
              </div>
              <button
                type="button"
                disabled={!pastedRaw.trim()}
                onClick={applyPastedBrief}
                className="h-9 px-4 rounded-full bs-momo-secondary text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Appliquer au formulaire
              </button>
            </div>
            <textarea
              rows={3}
              aria-label="Coller vos consignes pour le livre"
              value={pastedRaw}
              onChange={(e) => setPastedRaw(e.target.value)}
              placeholder="Ex: Rédige un manuel pratique de 80 pages sur la comptabilité des petites entreprises en Afrique de l'Ouest, niveau débutant à intermédiaire, avec études de cas, tableaux comparatifs et exercices corrigés…"
              className="w-full p-3.5 rounded-2xl bs-momo-input text-xs leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              {/* Informations générales */}
              <div className="bs-momo-glass rounded-[24px] p-5 sm:p-6 space-y-4">
                <h2
                  style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
                  className="text-base font-bold tracking-tight text-indigo-700 dark:text-cyan-300"
                >
                  1. Informations générales &amp; sujet
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                      Titre du livre *
                    </label>
                    <input
                      type="text"
                      aria-label="Titre du livre"
                      value={config.title}
                      onChange={(e) => updateField('title', e.target.value)}
                      placeholder="Ex: Maîtriser la gestion de projet agile"
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                      Sous-titre
                    </label>
                    <input
                      type="text"
                      value={config.subtitle || ''}
                      onChange={(e) => updateField('subtitle', e.target.value)}
                      placeholder="Méthodes, outils et retours d'expérience"
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                      Auteur(s)
                    </label>
                    <input
                      type="text"
                      value={config.author || ''}
                      onChange={(e) => updateField('author', e.target.value)}
                      placeholder="Nom de l'auteur"
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                      Type d’ouvrage *
                    </label>
                    <select
                      aria-label="Type d'ouvrage"
                      value={config.bookType}
                      onChange={(e) => {
                        const cat = e.target.value as ProjectCategory;
                        const label = PROJECT_CATEGORIES.find((c) => c.id === cat)?.label;
                        setConfig((prev) => ({ ...prev, bookType: cat, bookTypeLabel: label }));
                      }}
                      className="w-full h-10 px-3 rounded-xl bs-momo-input text-xs"
                    >
                      {PROJECT_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                      Sujet principal *
                    </label>
                    <input
                      type="text"
                      aria-label="Sujet principal"
                      value={config.subject}
                      onChange={(e) => updateField('subject', e.target.value)}
                      placeholder="Sujet précis traité"
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Langue</label>
                      <input
                        type="text"
                        value={config.language}
                        onChange={(e) => updateField('language', e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Contexte</label>
                      <input
                        type="text"
                        value={config.culturalContext || ''}
                        onChange={(e) => updateField('culturalContext', e.target.value)}
                        placeholder="Ex: Francophone, OHADA…"
                        className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                    Description détaillée &amp; consignes éditoriales *
                  </label>
                  <textarea
                    rows={3}
                    aria-label="Description détaillée"
                    value={config.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    placeholder="Décrivez précisément le contenu, les thèmes incontournables, l'approche souhaitée…"
                    className="w-full p-3.5 rounded-2xl bs-momo-input text-xs leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                    Objectif du livre *
                  </label>
                  <input
                    type="text"
                    value={config.objective}
                    onChange={(e) => updateField('objective', e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                  />
                </div>
              </div>

              {/* Public, Volume, Format & Style */}
              <div className="bs-momo-glass rounded-[24px] p-5 sm:p-6 space-y-4">
                <h2
                  style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
                  className="text-base font-bold tracking-tight text-indigo-700 dark:text-cyan-300"
                >
                  2. Public, volume, format &amp; style d’écriture
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Public cible</label>
                    <input
                      type="text"
                      value={config.targetAudience}
                      onChange={(e) => updateField('targetAudience', e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Niveau du lecteur</label>
                    <input
                      type="text"
                      value={config.readerLevel}
                      onChange={(e) => updateField('readerLevel', e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Format de page</label>
                    <select
                      value={config.format}
                      onChange={(e) => updateField('format', e.target.value as BookRequestConfig['format'])}
                      className="w-full h-10 px-3 rounded-xl bs-momo-input text-xs"
                    >
                      <option value="A4">A4 (210 × 297 mm)</option>
                      <option value="A5">A5 (148 × 210 mm)</option>
                      <option value="ROMAN">Roman (140 × 216 mm)</option>
                      <option value="POCHE">Poche (110 × 178 mm)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Pages cibles</label>
                    <input
                      type="number"
                      min={4}
                      max={600}
                      value={config.targetPages}
                      onChange={(e) => {
                        const p = Math.max(4, Math.min(600, Number(e.target.value) || 40));
                        setConfig((prev) => ({ ...prev, targetPages: p, targetWords: p * 210 }));
                      }}
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs font-editorial-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Mots cibles</label>
                    <input
                      type="number"
                      min={400}
                      max={180000}
                      step={500}
                      value={config.targetWords}
                      onChange={(e) => updateField('targetWords', Math.max(400, Number(e.target.value) || 4000))}
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs font-editorial-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Style rédactionnel</label>
                    <select
                      value={config.writingStyle}
                      onChange={(e) => updateField('writingStyle', e.target.value as WritingStyleKind)}
                      className="w-full h-10 px-3 rounded-xl bs-momo-input text-xs"
                    >
                      <option value="pedagogique">Pédagogique</option>
                      <option value="academique">Académique</option>
                      <option value="narratif">Narratif</option>
                      <option value="professionnel">Professionnel</option>
                      <option value="litteraire">Littéraire</option>
                      <option value="vulgarise">Vulgarisé</option>
                      <option value="pratique">Pratique</option>
                      <option value="scientifique">Scientifique</option>
                      <option value="personnalise">Personnalisé</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Ton</label>
                    <input
                      type="text"
                      value={config.tone}
                      onChange={(e) => updateField('tone', e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Marges</label>
                    <select
                      value={config.marginsPreset}
                      onChange={(e) => updateField('marginsPreset', e.target.value as BookRequestConfig['marginsPreset'])}
                      className="w-full h-10 px-3 rounded-xl bs-momo-input text-xs"
                    >
                      <option value="serre">Serrées</option>
                      <option value="normal">Normales</option>
                      <option value="large">Larges (aérées)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">Densité de lecture</label>
                    <select
                      value={config.density}
                      onChange={(e) => updateField('density', e.target.value as BookRequestConfig['density'])}
                      className="w-full h-10 px-3 rounded-xl bs-momo-input text-xs"
                    >
                      <option value="aeree">Aérée</option>
                      <option value="normale">Normale</option>
                      <option value="dense">Dense</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 pt-1 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeExamples}
                      onChange={(e) => updateField('includeExamples', e.target.checked)}
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                    <span>Exemples concrets</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeExercises}
                      onChange={(e) => updateField('includeExercises', e.target.checked)}
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                    <span>Exercices &amp; QCM</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeBibliography}
                      onChange={(e) => updateField('includeBibliography', e.target.checked)}
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                    <span>Bibliographie &amp; glossaire</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Colonne droite équilibrée : Sommaire/visuels, Modèle, Budget, Estimation, Historique */}
            <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
              {/* Mode de plan & Représentations visuelles */}
              <div className="bs-momo-glass rounded-[24px] p-5 sm:p-6 space-y-3.5">
                <h2
                  style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
                  className="text-base font-bold tracking-tight text-indigo-700 dark:text-cyan-300"
                >
                  3. Sommaire &amp; représentations visuelles
                </h2>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)]">Mode de plan</label>
                    <select
                      value={config.outlineMode}
                      onChange={(e) => updateField('outlineMode', e.target.value as BookRequestConfig['outlineMode'])}
                      className="w-full h-10 px-3 rounded-xl bs-momo-input text-xs"
                    >
                      <option value="auto">Automatique (Momo propose le plan)</option>
                      <option value="manual">Manuel (je saisis mon propre plan)</option>
                      <option value="imported">Importé / notes structurées</option>
                    </select>
                    {config.outlineMode !== 'auto' && (
                      <textarea
                        rows={4}
                        value={config.manualOutlineText || ''}
                        onChange={(e) => updateField('manualOutlineText', e.target.value)}
                        placeholder="Collez ou écrivez votre plan (Parties, Chapitres, Sous-sections)…"
                        className="w-full p-3 rounded-2xl bs-momo-input text-xs"
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[var(--bs-muted)]">
                      Représentations, graphiques &amp; figures
                    </label>
                    <select
                      aria-label="Mode de représentations visuelles"
                      value={config.visualMode}
                      onChange={(e) =>
                        updateField('visualMode', e.target.value as BookRequestConfig['visualMode'])
                      }
                      className="w-full h-10 px-3 rounded-xl bs-momo-input text-xs"
                    >
                      <option value="text-only">Texte éditorial uniquement</option>
                      <option value="smart-representations">Recommandé par Momo selon le sujet (encadrés, tableaux, graphiques, figures SVG)</option>
                      <option value="rich-visual">Riche (tableaux, schémas vectoriels, encadrés et graphiques réguliers)</option>
                    </select>
                    <p className="text-[11px] text-[var(--bs-muted)] leading-relaxed">
                      Couvertures purement typographiques et schémas/graphiques vectoriels modifiables dans BookStudio.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bs-momo-glass-glow rounded-[24px] p-5 sm:p-6 space-y-4">
              <h2
                style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
                className="text-base font-bold tracking-tight text-indigo-700 dark:text-cyan-300"
              >
                Qualité IA &amp; maîtrise du coût
              </h2>

              <div className="space-y-2.5">
                <label className="block text-[11px] font-semibold text-[var(--bs-muted)]">Palier de modèle</label>
                {(
                  [
                    {
                      id: 'economical' as const,
                      title: 'Économique',
                      desc: 'Rapide et léger pour plans, guides et premiers jets.',
                    },
                    {
                      id: 'standard' as const,
                      title: 'Éditorial avancé',
                      desc: 'Cohérence longue et rédaction approfondie.',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateField('modelTier', opt.id)}
                    className={`w-full text-left p-3.5 rounded-2xl transition ${
                      config.modelTier === opt.id
                        ? 'bs-momo-secondary ring-2 ring-indigo-500/45 dark:ring-cyan-300/45'
                        : 'bs-momo-btn'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{opt.title}</span>
                      {config.modelTier === opt.id && (
                        <Check className="w-4 h-4 text-indigo-700 dark:text-cyan-200" />
                      )}
                    </div>
                    <p className="text-[11px] opacity-80 mt-0.5 leading-snug">{opt.desc}</p>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1.5">
                  Plafond budgétaire avant confirmation (USD)
                </label>
                <input
                  type="number"
                  min={0.05}
                  max={200}
                  step={0.25}
                  value={config.maxBudgetUsd}
                  onChange={(e) => updateField('maxBudgetUsd', Math.max(0.05, Number(e.target.value) || 1))}
                  className="w-full h-10 px-3.5 rounded-xl bs-momo-input text-xs font-editorial-mono"
                />
              </div>

              {activeEstimate && (
                <div className="pt-3 border-t border-black/8 dark:border-white/12 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--bs-muted)]">Chapitres prévus</span>
                    <span className="font-editorial-mono font-bold">{activeEstimate.chapterCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--bs-muted)]">Tokens estimés</span>
                    <span className="font-editorial-mono">
                      {(activeEstimate.estimatedInputTokens + activeEstimate.estimatedOutputTokens).toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-black/8 dark:border-white/12">
                    <span className="font-bold">Coût estimé total</span>
                    <span className="font-editorial-mono font-bold text-indigo-700 dark:text-cyan-300">
                      ~{activeEstimate.totalEstimatedCostUsd.toFixed(4)} $
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[var(--bs-muted)] leading-snug pt-0.5">
                    {activeEstimate.pricingNote}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleGenerateOutline}
                className="w-full h-11 rounded-full bs-momo-primary text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
              >
                <BookOpen className="w-4 h-4" />
                {busy ? 'Préparation du sommaire…' : 'Générer le sommaire du livre'}
              </button>
            </div>

            {jobsList.length > 0 && (
              <div className="bs-momo-glass rounded-[24px] p-5 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-cyan-300">
                  <Clock className="w-3.5 h-3.5" />
                  Générations sauvegardées ({jobsList.length})
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                  {jobsList
                    .filter((j) => Boolean(j?.id))
                    .map((j) => (
                    <div
                      key={j.id}
                      className={`p-3 rounded-2xl flex items-center justify-between gap-2 transition ${
                        activeJob?.id === j.id
                          ? 'bs-momo-secondary'
                          : 'bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectSavedJob(j)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-bold truncate">
                          {j.outline?.title || j.config.title || 'Projet sans titre'}
                        </div>
                        <div className="text-[10.5px] text-[var(--bs-muted)] font-editorial-mono mt-0.5">
                          {j.status} · {j.chapters.filter((c) => c.status === 'completed').length}/{j.chapters.length} ch. · {j.totalCostUsd.toFixed(4)} $
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Supprimer ${j.config.title}`}
                        onClick={() => {
                          void deleteAiBookJob(j.id).then(() => {
                            setJobsList((prev) => prev.filter((item) => item.id !== j.id));
                            if (activeJob?.id === j.id) setActiveJob(null);
                          });
                        }}
                        className="w-7 h-7 rounded-full text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* ÉTAPE 2 : SOMMAIRE */}
      {step === 'outline' && (
        <OutlineEditorPanel
          config={config}
          outline={activeJob?.outline ?? null}
          busy={busy}
          onGenerateOutline={handleGenerateOutline}
          onSaveOutline={handleSaveOutline}
          onImportManualText={(text) => {
            setConfig((prev) => ({
              ...prev,
              outlineMode: 'imported',
              manualOutlineText: text,
            }));
            showToast('Plan importé. Cliquez sur « Générer le sommaire avec l’IA » pour le structurer.');
          }}
          onProceedToDesign={handleGenerateDesign}
        />
      )}

      {/* ÉTAPE 3 : DESIGN & APERÇU */}
      {step === 'design' && (
        <ArtDirectionPanel
          config={config}
          outline={activeJob?.outline ?? null}
          design={activeJob?.design ?? null}
          busy={busy}
          onGenerateDesign={handleGenerateDesign}
          onSaveDesign={handleSaveDesign}
          onProceedToGeneration={handleStartGeneration}
        />
      )}

      {/* ÉTAPE 4 : GÉNÉRATION PROGRESSIVE */}
      {step === 'generate' && activeJob && (
        <GenerationProgressPanel
          job={activeJob}
          busy={busy}
          onStart={handleStartGeneration}
          onPause={handlePause}
          onResume={handleResume}
          onCancel={handleCancel}
          onConfirmBudget={handleConfirmBudget}
          onRegenerateChapter={(chId) => void handleRegenerateChapter(chId)}
          onOpenReview={() => setStep('review')}
        />
      )}

      {/* ÉTAPE 5 : RÉVISION & OUVERTURE ÉDITEUR */}
      {step === 'review' && activeJob && (
        <BookReviewPanel
          job={activeJob}
          busy={busy}
          onSaveChapterManual={handleSaveChapterManual}
          onRegenerateChapter={handleRegenerateChapter}
          onOpenInBookStudio={handleOpenInEditor}
        />
      )}
    </section>
  );
};
