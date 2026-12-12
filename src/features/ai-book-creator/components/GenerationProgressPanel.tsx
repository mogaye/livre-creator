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
    <div className="space-y-5">
      {job.status === 'awaiting-budget-confirmation' && (
        <div className="bs-momo-glass rounded-[22px] border-amber-300/80 dark:border-amber-500/40 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-amber-950 dark:text-amber-200">
                Plafond budgétaire atteint ou dépassé
              </div>
              <p className="text-xs text-amber-900 dark:text-amber-300 mt-0.5">
                Coût estimé ({job.costEstimate?.totalEstimatedCostUsd.toFixed(4) ?? '—'} $) ou réel ({job.totalCostUsd.toFixed(4)} $) par rapport au plafond configuré ({job.config.maxBudgetUsd.toFixed(2)} $). Confirmez pour poursuivre.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirmBudget}
            className="h-9 px-5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Confirmer et poursuivre
          </button>
        </div>
      )}

      {job.lastError && (
        <div className="bs-momo-glass rounded-[22px] border-rose-300/80 dark:border-rose-500/40 p-4 text-xs text-rose-900 dark:text-rose-200">
          <span className="font-bold">Incident signalé : </span>
          {job.lastError}
        </div>
      )}

      <div className="bs-momo-glass-glow rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3
              style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
              className="text-base font-bold tracking-tight"
            >
              Rédaction progressive chapitre par chapitre
            </h3>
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
                className="h-9 px-5 rounded-full bs-momo-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                className="h-9 px-4 rounded-full bs-momo-btn text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                className="h-9 px-5 rounded-full bs-momo-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                className="h-9 px-4 rounded-full bs-momo-btn text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5" />
                Annuler
              </button>
            )}

            {completedCount > 0 && (
              <button
                type="button"
                onClick={onOpenReview}
                className="h-9 px-5 rounded-full bs-momo-secondary text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Réviser &amp; ouvrir dans l’éditeur
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="h-3 w-full rounded-full bs-momo-progress-track overflow-hidden">
            <div
              style={{ width: `${pct}%` }}
              className="h-full bs-momo-progress-fill transition-all duration-300 rounded-full"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--bs-muted)] font-editorial-mono">
            <span>Progression : {pct}%</span>
            <span>
              Encadrés : {job.representationsCount.callouts} · Tableaux : {job.representationsCount.tables} · Graphiques : {job.representationsCount.charts} · Figures SVG : {job.representationsCount.figures}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-black/8 dark:border-white/12">
          <div>
            <div className="text-[11px] text-[var(--bs-muted)]">Tokens utilisés</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5">
              {(job.totalInputTokens + job.totalOutputTokens).toLocaleString('fr-FR')}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--bs-muted)]">Coût estimé initial</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5">
              {job.costEstimate ? `${job.costEstimate.totalEstimatedCostUsd.toFixed(4)} $` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--bs-muted)]">Coût constaté serveur</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5 text-indigo-700 dark:text-cyan-300">
              {job.totalCostUsd.toFixed(4)} $
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--bs-muted)]">Chapitres en échec</div>
            <div className="text-sm font-bold font-editorial-mono mt-0.5">
              {failedCount}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        {job.chapters.map((ch) => (
          <div key={ch.chapterId} className="bs-momo-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {ch.status === 'completed' ? (
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-cyan-300 shrink-0" />
              ) : ch.status === 'generating' ? (
                <Loader2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 animate-spin shrink-0" />
              ) : ch.status === 'failed' ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              ) : (
                <span className="w-4 h-4 rounded-full border-2 border-indigo-300 dark:border-indigo-500/50 shrink-0" />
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
                className="h-8 px-3.5 rounded-full bs-momo-btn text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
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
