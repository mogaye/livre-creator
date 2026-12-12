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
    <div className="space-y-5">
      <div className="bs-momo-glass-glow rounded-[24px] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3
            style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
            className="text-base font-bold tracking-tight"
          >
            Vérification finale &amp; Assemblage BookStudio
          </h3>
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
          className="h-10 px-5 rounded-full bs-momo-primary text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <BookOpenCheck className="w-4 h-4" />
          Ouvrir dans l’éditeur BookStudio
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 bs-momo-glass rounded-[24px] p-4 space-y-2 max-h-[600px] overflow-y-auto lg:sticky lg:top-20">
          <div className="text-xs font-bold tracking-tight text-indigo-700 dark:text-cyan-300 px-1 mb-2">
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
                className={`w-full text-left p-3 rounded-2xl transition ${
                  active
                    ? 'bs-momo-secondary'
                    : 'hover:bg-white/50 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-xs font-bold truncate">
                  {ch.number}. {ch.title}
                </div>
                <div className="text-[11px] opacity-75 font-editorial-mono mt-0.5">
                  {ch.wordCount.toLocaleString('fr-FR')} mots · {ch.blocks.length} blocs
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 bs-momo-glass-glow rounded-[24px] p-5 sm:p-6 space-y-4">
          {activeChapter ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/12">
                <div>
                  <div className="text-[11px] font-semibold text-indigo-700 dark:text-cyan-300">
                    Chapitre {activeChapter.number}
                  </div>
                  {editing ? (
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 h-9 px-3 rounded-xl bs-momo-input text-sm font-bold w-full min-w-[260px]"
                    />
                  ) : (
                    <h4
                      style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
                      className="text-base font-bold tracking-tight"
                    >
                      {activeChapter.title}
                    </h4>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {editing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="h-9 px-4 rounded-full bs-momo-btn text-xs font-semibold whitespace-nowrap shrink-0"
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
                        className="h-9 px-4 rounded-full bs-momo-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Enregistrer
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={beginEdit}
                      className="h-9 px-4 rounded-full bs-momo-btn text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Modifier le texte
                    </button>
                  )}
                </div>
              </div>

              {activeChapter.factCheckNotes.length > 0 && (
                <div className="rounded-2xl bg-amber-50/75 dark:bg-amber-950/35 border border-amber-300/70 dark:border-amber-600/40 p-3.5 text-xs space-y-1">
                  <div className="font-bold text-amber-950 dark:text-amber-300 flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5" />
                    Points à relire ou vérifier
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-amber-900 dark:text-amber-200">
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
                        <span className="text-[10px] font-editorial-mono text-[var(--bs-muted)]">
                          {block.type}
                        </span>
                        <textarea
                          rows={block.type === 'heading' ? 1 : 3}
                          value={block.content}
                          onChange={(e) => handleParagraphEdit(i, e.target.value)}
                          className="w-full p-3 rounded-2xl bs-momo-input text-xs leading-relaxed"
                        />
                      </div>
                    );
                  }

                  if (block.type === 'heading') {
                    return (
                      <h5 key={i} className="text-sm font-bold text-indigo-800 dark:text-cyan-300 pt-2">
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
                      <blockquote
                        key={i}
                        className="rounded-2xl bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/10 p-3 italic text-xs text-[var(--bs-muted)]"
                      >
                        {block.content} {block.attribution ? `— ${block.attribution}` : ''}
                      </blockquote>
                    );
                  }
                  if (block.type === 'callout') {
                    return (
                      <div
                        key={i}
                        className="rounded-2xl bg-white/55 dark:bg-white/5 border border-white/65 dark:border-white/12 p-3.5 text-xs"
                      >
                        <div className="font-bold text-indigo-700 dark:text-cyan-300 mb-1">
                          [{block.variant}] {block.title}
                        </div>
                        <p className="leading-relaxed">{block.content}</p>
                      </div>
                    );
                  }
                  if (block.type === 'table') {
                    return (
                      <div key={i} className="overflow-x-auto rounded-xl border border-white/65 dark:border-white/15 text-[11px]">
                        <table className="w-full text-left">
                          <thead className="bg-indigo-600 text-white">
                            <tr>
                              {block.headers.map((h, hi) => (
                                <th key={hi} className="px-2.5 py-1.5 font-semibold">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((r, ri) => (
                              <tr key={ri} className="border-t border-black/8 dark:border-white/10">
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
                      <div key={i} className="rounded-2xl border border-white/65 dark:border-white/15 p-3 text-xs bg-white/45 dark:bg-white/5">
                        <div className="font-bold text-indigo-700 dark:text-cyan-300">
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
                      <div key={i} className="rounded-2xl border border-white/65 dark:border-white/15 p-3 text-xs bg-white/45 dark:bg-white/5">
                        <div className="font-bold text-indigo-700 dark:text-cyan-300">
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
                      <div key={i} className="rounded-xl bg-white/50 dark:bg-white/5 p-2 font-editorial-mono text-xs text-center">
                        {block.latex}
                      </div>
                    );
                  }
                  return null;
                })}
              </div>

              <div className="pt-3 border-t border-black/8 dark:border-white/12 flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={guidance}
                  onChange={(e) => setGuidance(e.target.value)}
                  placeholder="Consigne optionnelle pour régénérer ce chapitre (ex: ajouter plus d'exemples)…"
                  className="flex-1 min-w-[220px] h-10 px-3.5 rounded-xl bs-momo-input text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onRegenerateChapter(activeChapter.chapterId, guidance.trim() || undefined);
                    setGuidance('');
                  }}
                  className="h-10 px-4 rounded-full bs-momo-btn text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
