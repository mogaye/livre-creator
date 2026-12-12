import React, { useMemo, useState } from 'react';
import { BookOpenCheck, Edit3, FileCheck2, RefreshCw, Save } from 'lucide-react';
import { paginateDocument } from '../../../core/layout/paginator.ts';
import type { BookDocument } from '../../../core/model/types.ts';
import type { EditorialBlock, GenerationJobState } from '../types/index.ts';
import { convertGeneratedBookToBookDocument } from '../utils/documentConverter.ts';

interface Props {
  job: GenerationJobState;
  busy: boolean;
  onSaveChapterManual: (chapterId: string, payload: { title?: string; blocks: EditorialBlock[] }) => void;
  onRegenerateChapter: (chapterId: string, guidance?: string) => void;
  onOpenInBookStudio: (doc: BookDocument) => void;
}

export const BookReviewPanel: React.FC<Props> = ({
  job,
  busy,
  onSaveChapterManual,
  onRegenerateChapter,
  onOpenInBookStudio,
}) => {
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    job.chapters[0]?.chapterId || ''
  );
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editBlocks, setEditBlocks] = useState<EditorialBlock[]>([]);
  const [guidance, setGuidance] = useState('');

  const convertedDoc = useMemo(() => {
    if (!job.outline || !job.design) return null;
    return convertGeneratedBookToBookDocument({
      config: job.config,
      outline: job.outline,
      design: job.design,
      chapters: job.chapters,
      bibliography: job.bibliography,
      glossary: job.glossary,
    });
  }, [job]);

  const layoutResult = useMemo(() => {
    if (!convertedDoc) return null;
    return paginateDocument(convertedDoc);
  }, [convertedDoc]);

  const activeChapter =
    job.chapters.find((c) => c.chapterId === selectedChapterId) ?? job.chapters[0] ?? null;

  const beginEdit = () => {
    if (!activeChapter) return;
    setEditTitle(activeChapter.title);
    setEditBlocks(structuredClone(activeChapter.blocks));
    setEditing(true);
  };

  const handleParagraphEdit = (idx: number, content: string) => {
    setEditBlocks((prev) =>
      prev.map((b, i) => {
        if (i !== idx) return b;
        if (b.type === 'paragraph' || b.type === 'heading' || b.type === 'quote') {
          return { ...b, content };
        }
        if (b.type === 'callout') {
          return { ...b, content };
        }
        return b;
      })
    );
  };

  return (
    <div className="space-y-4">
      <div className="bs-ai-green-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold">Vérification finale &amp; Assemblage BookStudio</h3>
          <p className="text-xs text-[var(--bs-muted)] font-editorial-mono mt-0.5">
            {layoutResult ? `${layoutResult.pages.length} pages paginées` : '—'} ·{' '}
            {layoutResult ? `${layoutResult.wordCount.toLocaleString('fr-FR')} mots` : '—'} ·{' '}
            {job.bibliography.length} références · {job.glossary.length} termes de glossaire
          </p>
        </div>

        <button
          type="button"
          disabled={!convertedDoc}
          onClick={() => convertedDoc && onOpenInBookStudio(convertedDoc)}
          className="h-10 px-5 rounded-xl bs-ai-green-primary text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
        >
          <BookOpenCheck className="w-4 h-4" />
          Ouvrir dans l’éditeur BookStudio
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bs-ai-green-card rounded-2xl p-4 space-y-2 max-h-[600px] overflow-y-auto">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2">
            Chapitres ({job.chapters.length})
          </div>
          {job.chapters.map((ch) => {
            const active = ch.chapterId === activeChapter?.chapterId;
            return (
              <button
                key={ch.chapterId}
                type="button"
                onClick={() => {
                  setSelectedChapterId(ch.chapterId);
                  setEditing(false);
                }}
                className={`w-full text-left p-2.5 rounded-xl border transition ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                    : 'border-transparent hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20'
                }`}
              >
                <div className="text-xs font-bold truncate">
                  {ch.number}. {ch.title}
                </div>
                <div className="text-[11px] text-[var(--bs-muted)] font-editorial-mono mt-0.5">
                  {ch.wordCount.toLocaleString('fr-FR')} mots · {ch.blocks.length} blocs
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 bs-ai-green-card rounded-2xl p-5 space-y-4">
          {activeChapter ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-200/70 dark:border-emerald-900/40">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Chapitre {activeChapter.number}
                  </div>
                  {editing ? (
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 h-8 px-2.5 rounded-lg bs-ai-green-input text-sm font-bold w-full min-w-[260px]"
                    />
                  ) : (
                    <h4 className="text-base font-bold">{activeChapter.title}</h4>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {editing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="h-8 px-3 rounded-lg border border-emerald-200 text-xs font-semibold"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          onSaveChapterManual(activeChapter.chapterId, {
                            title: editTitle,
                            blocks: editBlocks,
                          });
                          setEditing(false);
                        }}
                        className="h-8 px-3 rounded-lg bs-ai-green-primary text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Enregistrer
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={beginEdit}
                      className="h-8 px-3 rounded-lg border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Modifier le texte
                    </button>
                  )}
                </div>
              </div>

              {activeChapter.factCheckNotes.length > 0 && (
                <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs space-y-1">
                  <div className="font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5" />
                    Points à relire ou vérifier
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-amber-800 dark:text-amber-200">
                    {activeChapter.factCheckNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {(editing ? editBlocks : activeChapter.blocks).map((block, i) => {
                  if (editing && (block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote' || block.type === 'callout')) {
                    return (
                      <div key={i} className="space-y-1">
                        <span className="text-[10px] font-editorial-mono uppercase text-[var(--bs-muted)]">
                          {block.type}
                        </span>
                        <textarea
                          rows={block.type === 'heading' ? 1 : 3}
                          value={block.content}
                          onChange={(e) => handleParagraphEdit(i, e.target.value)}
                          className="w-full p-2.5 rounded-xl bs-ai-green-input text-xs leading-relaxed"
                        />
                      </div>
                    );
                  }

                  if (block.type === 'heading') {
                    return (
                      <h5 key={i} className="text-sm font-bold text-emerald-900 dark:text-emerald-300 pt-2">
                        {block.content}
                      </h5>
                    );
                  }
                  if (block.type === 'paragraph') {
                    return (
                      <p key={i} className="text-xs leading-relaxed text-[var(--bs-text)]">
                        {block.content}
                      </p>
                    );
                  }
                  if (block.type === 'list') {
                    return (
                      <ul key={i} className="list-disc pl-5 text-xs space-y-1">
                        {block.items.map((it, idx) => (
                          <li key={idx}>{it}</li>
                        ))}
                      </ul>
                    );
                  }
                  if (block.type === 'quote') {
                    return (
                      <blockquote key={i} className="border-l-2 border-emerald-500 pl-3 italic text-xs text-[var(--bs-muted)]">
                        {block.content} {block.attribution ? `— ${block.attribution}` : ''}
                      </blockquote>
                    );
                  }
                  if (block.type === 'callout') {
                    return (
                      <div key={i} className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-xs">
                        <div className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                          [{block.variant}] {block.title}
                        </div>
                        <p className="leading-relaxed">{block.content}</p>
                      </div>
                    );
                  }
                  if (block.type === 'table') {
                    return (
                      <div key={i} className="overflow-x-auto rounded-lg border border-emerald-200 dark:border-emerald-800 text-[11px]">
                        <table className="w-full text-left">
                          <thead className="bg-emerald-700 text-white">
                            <tr>
                              {block.headers.map((h, hi) => (
                                <th key={hi} className="px-2.5 py-1.5 font-semibold">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((r, ri) => (
                              <tr key={ri} className="border-t border-emerald-100 dark:border-emerald-900/40">
                                {r.map((c, ci) => (
                                  <td key={ci} className="px-2.5 py-1.5">{c}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }
                  if (block.type === 'chart') {
                    return (
                      <div key={i} className="rounded-xl border border-emerald-200 dark:border-emerald-800 p-3 text-xs bg-emerald-50/40 dark:bg-emerald-950/20">
                        <div className="font-bold text-emerald-800 dark:text-emerald-300">
                          Graphique natif ({block.chartType}) : {block.title}
                        </div>
                        <div className="text-[11px] text-[var(--bs-muted)] mt-1">
                          Données : {block.labels.join(', ')}
                        </div>
                      </div>
                    );
                  }
                  if (block.type === 'figure') {
                    return (
                      <div key={i} className="rounded-xl border border-emerald-200 dark:border-emerald-800 p-3 text-xs bg-emerald-50/40 dark:bg-emerald-950/20">
                        <div className="font-bold text-emerald-800 dark:text-emerald-300">
                          Figure vectorielle ({block.figureKind}) : {block.title}
                        </div>
                        <div className="text-[11px] text-[var(--bs-muted)] mt-1">
                          Nœuds : {block.nodes.map((n) => n.label).join(' → ')}
                        </div>
                      </div>
                    );
                  }
                  if (block.type === 'equation') {
                    return (
                      <div key={i} className="rounded-lg bg-emerald-50/50 dark:bg-emerald-950/30 p-2 font-editorial-mono text-xs text-center">
                        {block.latex}
                      </div>
                    );
                  }
                  return null;
                })}
              </div>

              <div className="pt-3 border-t border-emerald-200/70 dark:border-emerald-900/40 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={guidance}
                  onChange={(e) => setGuidance(e.target.value)}
                  placeholder="Consigne optionnelle pour régénérer ce chapitre (ex: ajouter plus d'exemples)…"
                  className="flex-1 min-w-[220px] h-9 px-3 rounded-xl bs-ai-green-input text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onRegenerateChapter(activeChapter.chapterId, guidance.trim() || undefined);
                    setGuidance('');
                  }}
                  className="h-9 px-3.5 rounded-xl border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Régénérer ce chapitre
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs text-[var(--bs-muted)]">Aucun chapitre disponible pour le moment.</div>
          )}
        </div>
      </div>
    </div>
  );
};
