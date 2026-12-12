import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react';
import type { GenerationJobState } from '../types/index.ts';

interface Props {
  job: GenerationJobState;
  busy: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onConfirmBudget: () => void;
  onRegenerateChapter: (chapterId: string) => void;
  onOpenReview: () => void;
}

export const GenerationProgressPanel: React.FC<Props> = ({
  job,
  busy,
  onStart,
  onPause,
  onResume,
  onCancel,
  onConfirmBudget,
  onRegenerateChapter,
  onOpenReview,
}) => {
  const completedCount = job.chapters.filter((c) => c.status === 'completed').length;
  const failedCount = job.chapters.filter((c) => c.status === 'failed').length;
  const totalCount = job.chapters.length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-4">
      {job.status === 'awaiting-budget-confirmation' && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Plafond budgétaire atteint ou dépassé
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                Coût estimé ({job.costEstimate?.totalEstimatedCostUsd.toFixed(4) ?? '—'} $) ou réel ({job.totalCostUsd.toFixed(4)} $) par rapport au plafond configuré ({job.config.maxBudgetUsd.toFixed(2)} $). Confirmez pour poursuivre.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirmBudget}
            className="h-9 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
          >
            Confirmer et poursuivre
          </button>
        </div>
      )}

      {job.lastError && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-700 p-4 text-xs text-rose-800 dark:text-rose-200">
          <span className="font-bold">Incident signalé : </span>
          {job.lastError}
        </div>
      )}

      <div className="bs-ai-green-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Rédaction progressive chapitre par chapitre</h3>
            <p className="text-xs text-[var(--bs-muted)] mt-0.5 font-editorial-mono">
              {completedCount} / {totalCount} chapitres terminés · {job.totalWordsGenerated.toLocaleString('fr-FR')} mots générés · Coût réel : {job.totalCostUsd.toFixed(4)} $
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(job.status === 'ready' || job.status === 'planned') && (
              <button
                type="button"
                disabled={busy}
                onClick={onStart}
                className="h-9 px-4 rounded-xl bs-ai-green-primary text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Démarrer la génération
              </button>
            )}

            {job.status === 'running' && (
              <button
                type="button"
                disabled={busy}
                onClick={onPause}
                className="h-9 px-3.5 rounded-xl border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
            )}

            {(job.status === 'paused' || job.status === 'failed') && (
              <button
                type="button"
                disabled={busy}
                onClick={onResume}
                className="h-9 px-4 rounded-xl bs-ai-green-primary text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Reprendre
              </button>
            )}

            {job.status !== 'completed' && job.status !== 'cancelled' && (
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="h-9 px-3 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-50"
              >
                <Square className="w-3.5 h-3.5" />
                Annuler
              </button>
            )}

            {completedCount > 0 && (
              <button
                type="button"
                onClick={onOpenReview}
                className="h-9 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold"
              >
                Réviser &amp; ouvrir dans l’éditeur
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-emerald-100 dark:bg-emerald-950/60 overflow-hidden">
            <div
              style={{ width: `${pct}%` }}
              className="h-full bg-emerald-600 transition-all duration-300 rounded-full"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--bs-muted)] font-editorial-mono">
            <span>Progression : {pct}%</span>
            <span>
              Encadrés : {job.representationsCount.callouts} · Tableaux : {job.representationsCount.tables} · Graphiques : {job.representationsCount.charts} · Figures SVG : {job.representationsCount.figures}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 p-3">
            <div className="text-[11px] text-[var(--bs-muted)]">Tokens utilisés</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5">
              {(job.totalInputTokens + job.totalOutputTokens).toLocaleString('fr-FR')}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 p-3">
            <div className="text-[11px] text-[var(--bs-muted)]">Coût estimé initial</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5">
              {job.costEstimate ? `${job.costEstimate.totalEstimatedCostUsd.toFixed(4)} $` : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 p-3">
            <div className="text-[11px] text-[var(--bs-muted)]">Coût constaté serveur</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5 text-emerald-700 dark:text-emerald-400">
              {job.totalCostUsd.toFixed(4)} $
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 p-3">
            <div className="text-[11px] text-[var(--bs-muted)]">Chapitres en échec</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5">
              {failedCount}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        {job.chapters.map((ch) => (
          <div key={ch.chapterId} className="bs-ai-green-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {ch.status === 'completed' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : ch.status === 'generating' ? (
                <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
              ) : ch.status === 'failed' ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <span className="w-4 h-4 rounded-full border-2 border-emerald-300 dark:border-emerald-700 shrink-0" />
              )}

              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  Chapitre {ch.number} — {ch.title}
                </div>
                <div className="text-[11px] text-[var(--bs-muted)] font-editorial-mono">
                  {ch.status === 'completed'
                    ? `${ch.wordCount.toLocaleString('fr-FR')} mots · ${ch.blocks.length} blocs`
                    : ch.status === 'generating'
                    ? 'Rédaction et mise en structure en cours…'
                    : ch.status === 'failed'
                    ? ch.error || 'Échec de génération'
                    : 'En attente'}
                </div>
              </div>
            </div>

            {(ch.status === 'completed' || ch.status === 'failed') && (
              <button
                type="button"
                disabled={busy || job.status === 'running'}
                onClick={() => onRegenerateChapter(ch.chapterId)}
                className="h-8 px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                {ch.status === 'failed' ? 'Réessayer' : 'Régénérer'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
