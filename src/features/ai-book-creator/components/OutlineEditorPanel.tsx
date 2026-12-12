import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BookOutline, BookRequestConfig, OutlineChapterSpec } from '../types/index.ts';

interface Props {
  config: BookRequestConfig;
  outline: BookOutline | null;
  busy: boolean;
  onGenerateOutline: () => void;
  onSaveOutline: (outline: BookOutline) => void;
  onImportManualText: (text: string) => void;
  onProceedToDesign: () => void;
}

export const OutlineEditorPanel: React.FC<Props> = ({
  config,
  outline,
  busy,
  onGenerateOutline,
  onSaveOutline,
  onImportManualText,
  onProceedToDesign,
}) => {
  const [draft, setDraft] = useState<BookOutline | null>(outline);
  const [dirty, setDirty] = useState(false);

  React.useEffect(() => {
    setDraft(outline);
    setDirty(false);
  }, [outline]);

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let text = '';
      if (file.name.toLowerCase().endsWith('.docx')) {
        const mammoth = await import('mammoth');
        const buf = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: buf });
        text = res.value;
      } else {
        text = await file.text();
      }
      if (text.trim()) {
        onImportManualText(text.trim());
      }
    } catch {
      // Silencieux si format illisible
    } finally {
      e.target.value = '';
    }
  };

  const updateChapter = (index: number, patch: Partial<OutlineChapterSpec>) => {
    if (!draft) return;
    const chapters = draft.chapters.map((ch, idx) => (idx === index ? { ...ch, ...patch } : ch));
    const totalTargetWords = chapters.reduce((s, c) => s + c.targetWords, 0);
    setDraft({ ...draft, chapters, totalTargetWords });
    setDirty(true);
  };

  const moveChapter = (index: number, dir: -1 | 1) => {
    if (!draft) return;
    const target = index + dir;
    if (target < 0 || target >= draft.chapters.length) return;
    const chapters = [...draft.chapters];
    const [item] = chapters.splice(index, 1);
    chapters.splice(target, 0, item);
    const renumbered = chapters.map((ch, i) => ({ ...ch, number: String(i + 1) }));
    setDraft({ ...draft, chapters: renumbered });
    setDirty(true);
  };

  const addChapter = () => {
    if (!draft) return;
    const nextNum = draft.chapters.length + 1;
    const newCh: OutlineChapterSpec = {
      id: `ch-${Date.now().toString(36)}`,
      number: String(nextNum),
      title: `Nouveau chapitre ${nextNum}`,
      summary: 'Résumé du chapitre à développer.',
      objective: 'Objectif clé de ce chapitre.',
      targetWords: 1200,
      estimatedPages: 4,
      sections: [
        {
          id: `sec-${Date.now().toString(36)}-1`,
          title: 'Introduction et contexte',
          summary: 'Présentation des notions clés.',
          keyPoints: ['Point clé 1', 'Point clé 2'],
        },
      ],
      suggestedElements: {
        callouts: config.visualMode === 'text-only' ? [] : ['retenir'],
        tables: config.visualMode === 'rich-visual' ? 1 : 0,
        charts: 0,
        figures: 0,
        exercises: config.includeExercises ? 1 : 0,
        equations: 0,
      },
      sourcesToVerify: [],
    };
    const chapters = [...draft.chapters, newCh];
    setDraft({
      ...draft,
      chapters,
      totalTargetWords: chapters.reduce((s, c) => s + c.targetWords, 0),
    });
    setDirty(true);
  };

  const removeChapter = (index: number) => {
    if (!draft || draft.chapters.length <= 1) return;
    const chapters = draft.chapters
      .filter((_, i) => i !== index)
      .map((ch, i) => ({ ...ch, number: String(i + 1) }));
    setDraft({
      ...draft,
      chapters,
      totalTargetWords: chapters.reduce((s, c) => s + c.targetWords, 0),
    });
    setDirty(true);
  };

  if (!draft) {
    return (
      <div className="bs-ai-green-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Sommaire &amp; Architecture du livre</h3>
            <p className="text-xs text-[var(--bs-muted)] mt-0.5">
              L’IA structure votre sommaire chapitre par chapitre selon vos consignes, votre volume cible et vos représentations visuelles.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="cursor-pointer h-9 px-3 rounded-xl border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/40">
              <Upload className="w-3.5 h-3.5" />
              Importer un plan (.txt/.md/.docx)
              <input type="file" accept=".txt,.md,.docx" onChange={handleFileImport} className="sr-only" />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={onGenerateOutline}
              className="h-9 px-4 rounded-xl bs-ai-green-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <BookOpen className="w-3.5 h-3.5" />
              {busy ? 'Structuration en cours…' : 'Générer le sommaire avec l’IA'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bs-ai-green-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Plan éditorial modifiable</h3>
            <p className="text-xs text-[var(--bs-muted)] font-editorial-mono mt-0.5">
              {draft.chapters.length} chapitres · {draft.totalTargetWords.toLocaleString('fr-FR')} mots cibles · ~{draft.estimatedPages} pages
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onGenerateOutline}
              className="h-9 px-3 rounded-xl border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-60"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Régénérer le plan
            </button>
            {dirty && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onSaveOutline(draft);
                  setDirty(false);
                }}
                className="h-9 px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer les modifications
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (dirty) {
                  onSaveOutline(draft);
                  setDirty(false);
                }
                onProceedToDesign();
              }}
              className="h-9 px-4 rounded-xl bs-ai-green-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              Valider &amp; concevoir le design
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Titre du livre</label>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => {
                setDraft({ ...draft, title: e.target.value });
                setDirty(true);
              }}
              className="w-full h-9 px-3 rounded-xl bs-ai-green-input text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Sous-titre</label>
            <input
              type="text"
              value={draft.subtitle}
              onChange={(e) => {
                setDraft({ ...draft, subtitle: e.target.value });
                setDirty(true);
              }}
              className="w-full h-9 px-3 rounded-xl bs-ai-green-input text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Résumé éditorial global</label>
          <textarea
            rows={2}
            value={draft.globalSummary}
            onChange={(e) => {
              setDraft({ ...draft, globalSummary: e.target.value });
              setDirty(true);
            }}
            className="w-full p-2.5 rounded-xl bs-ai-green-input text-xs leading-relaxed"
          />
        </div>
      </div>

      <div className="space-y-3">
        {draft.chapters.map((ch, idx) => (
          <div key={ch.id} className="bs-ai-green-card rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <span className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-editorial-mono text-xs font-bold flex items-center justify-center shrink-0">
                  {ch.number}
                </span>
                <input
                  type="text"
                  aria-label={`Titre du chapitre ${ch.number}`}
                  value={ch.title}
                  onChange={(e) => updateChapter(idx, { title: e.target.value })}
                  className="flex-1 h-8 px-2.5 rounded-lg bs-ai-green-input text-xs font-bold"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="text-[11px] text-[var(--bs-muted)] flex items-center gap-1">
                  Mots :
                  <input
                    type="number"
                    min={200}
                    max={15000}
                    step={100}
                    value={ch.targetWords}
                    onChange={(e) =>
                      updateChapter(idx, {
                        targetWords: Math.max(200, Math.min(15000, Number(e.target.value) || 800)),
                      })
                    }
                    className="w-20 h-8 px-2 rounded-lg bs-ai-green-input text-xs font-editorial-mono text-right"
                  />
                </label>

                <button
                  type="button"
                  title="Monter"
                  aria-label={`Monter le chapitre ${ch.number}`}
                  disabled={idx === 0}
                  onClick={() => moveChapter(idx, -1)}
                  className="w-7 h-7 rounded-lg border border-emerald-200 dark:border-emerald-800 flex items-center justify-center disabled:opacity-40"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Descendre"
                  aria-label={`Descendre le chapitre ${ch.number}`}
                  disabled={idx === draft.chapters.length - 1}
                  onClick={() => moveChapter(idx, 1)}
                  className="w-7 h-7 rounded-lg border border-emerald-200 dark:border-emerald-800 flex items-center justify-center disabled:opacity-40"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Supprimer ce chapitre"
                  aria-label={`Supprimer le chapitre ${ch.number}`}
                  disabled={draft.chapters.length <= 1}
                  onClick={() => removeChapter(idx)}
                  className="w-7 h-7 rounded-lg border border-rose-200 text-rose-600 flex items-center justify-center disabled:opacity-40 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10.5px] font-semibold text-[var(--bs-muted)] mb-1">Résumé</label>
                <textarea
                  rows={2}
                  value={ch.summary}
                  onChange={(e) => updateChapter(idx, { summary: e.target.value })}
                  className="w-full p-2 rounded-lg bs-ai-green-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-[var(--bs-muted)] mb-1">
                  Objectif &amp; sections ({ch.sections.length})
                </label>
                <input
                  type="text"
                  value={ch.objective}
                  onChange={(e) => updateChapter(idx, { objective: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg bs-ai-green-input text-xs mb-1.5"
                />
                <div className="text-[11px] text-[var(--bs-muted)] truncate">
                  Sections : {ch.sections.map((s) => s.title).join(' · ')}
                </div>
              </div>
            </div>

            {config.visualMode !== 'text-only' && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[var(--bs-muted)] font-editorial-mono">
                <span>Encadrés : {ch.suggestedElements.callouts.join(', ') || 'auto'}</span>
                <span>·</span>
                <span>Tableaux : {ch.suggestedElements.tables}</span>
                <span>·</span>
                <span>Graphiques : {ch.suggestedElements.charts}</span>
                <span>·</span>
                <span>Figures SVG : {ch.suggestedElements.figures}</span>
                {ch.suggestedElements.exercises > 0 && (
                  <>
                    <span>·</span>
                    <span>Exercices : {ch.suggestedElements.exercises}</span>
                  </>
                )}
              </div>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={addChapter}
          className="w-full h-10 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Ajouter un chapitre au sommaire
        </button>
      </div>
    </div>
  );
};
