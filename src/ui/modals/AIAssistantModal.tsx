import React, { useState } from 'react';
import { Check, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { createId } from '../../core/model/defaults';
import { type AIActionType, type AIProposal, runAIAssistant } from '../../core/ai/aiAssistant';
import { useBookStudio } from '../../state/useBookStudio';

const AI_ACTIONS: { id: AIActionType; label: string; group: 'Rédaction' | 'Éditorial' | 'Graphique' }[] = [
  { id: 'develop', label: 'Développer une idée', group: 'Rédaction' },
  { id: 'rephrase', label: 'Améliorer / Reformuler', group: 'Rédaction' },
  { id: 'simplify', label: 'Simplifier le niveau', group: 'Rédaction' },
  { id: 'summarize', label: 'Résumer le passage', group: 'Rédaction' },
  { id: 'create-callout', label: 'Créer un encadré « À retenir »', group: 'Éditorial' },
  { id: 'create-exercise', label: 'Créer un exercice + corrigé', group: 'Éditorial' },
  { id: 'create-revision-sheet', label: 'Transformer en fiche de révision', group: 'Éditorial' },
  { id: 'generate-outline', label: 'Proposer un plan de section', group: 'Éditorial' },
  { id: 'check-editorial', label: 'Audit éditorial & équilibre des pages', group: 'Éditorial' },
  { id: 'generate-illustration', label: 'Générer une illustration pédagogique SVG', group: 'Graphique' },
];

export const AIAssistantModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    doc,
    layout,
    activePageIndex,
    selectedBlockId,
    preferences,
    updateBlock,
    insertBlockAfter,
    addCanvasElement,
    mutateDoc,
    showToast,
  } = useBookStudio();

  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId);
  const initialSource = selectedBlock ? getPlainTextFromRuns(selectedBlock.runs) : doc.title;

  const [action, setAction] = useState<AIActionType>('develop');
  const [promptInput, setPromptInput] = useState(initialSource);
  const [loading, setLoading] = useState(false);
  const [proposal, setProposal] = useState<AIProposal | null>(null);
  const [editedText, setEditedText] = useState('');

  const handleRun = async () => {
    setLoading(true);
    try {
      const secId = layout.pages[activePageIndex]?.sectionId ?? doc.sections[0].id;
      const res = await runAIAssistant(doc, action, promptInput, secId, selectedBlock?.chapterId, preferences);
      setProposal(res);
      setEditedText(res.suggestedReplacementText ?? res.previewText);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = () => {
    if (!proposal) return;

    if (proposal.suggestedIllustrationDataUrl) {
      addCanvasElement(
        {
          id: createId('ai_img'),
          pageIndex: activePageIndex,
          pageId: layout.pages[activePageIndex]?.id ?? 'page-1',
          type: 'image',
          layerName: 'Illustration IA',
          xMm: 28,
          yMm: 75,
          widthMm: 148,
          heightMm: 88,
          rotationDeg: 0,
          zIndex: doc.elements.length + 1,
          opacity: 1,
          locked: false,
          visible: true,
          wrapMode: 'top-bottom',
          anchorType: 'page',
          imageData: {
            src: proposal.suggestedIllustrationDataUrl,
            alt: promptInput || 'Illustration pédagogique',
            caption: `Schéma : ${promptInput.slice(0, 60)}`,
            frame: 'rounded',
            filters: { brightness: 100, contrast: 100, saturate: 100 },
          },
        },
        'Illustration IA insérée'
      );
      showToast('Illustration vectorielle insérée sur la page');
      onClose();
      return;
    }

    if (proposal.suggestedBlocks && proposal.suggestedBlocks.length > 0) {
      mutateDoc((prev) => {
        const idx = selectedBlock ? prev.flow.findIndex((b) => b.id === selectedBlock.id) : prev.flow.length - 1;
        const nextFlow = [...prev.flow];
        nextFlow.splice(idx >= 0 ? idx + 1 : nextFlow.length, 0, ...proposal.suggestedBlocks!);
        return { ...prev, flow: nextFlow };
      }, `Assistant IA : ${proposal.title}`);
      showToast('Proposition IA insérée dans le document');
      onClose();
      return;
    }

    if (selectedBlock && editedText.trim()) {
      updateBlock(
        selectedBlock.id,
        { runs: [{ ...(selectedBlock.runs[0] ?? {}), text: editedText.trim() }] },
        `Assistant IA : ${proposal.title}`
      );
      showToast('Bloc mis à jour avec la proposition validée');
      onClose();
      return;
    }

    insertBlockAfter(
      null,
      {
        id: createId('blk'),
        sectionId: doc.sections[0].id,
        type: 'paragraph',
        styleId: 'body',
        runs: [{ text: editedText.trim() }],
      },
      'Insertion texte IA'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-3xl border border-[var(--bs-border)] bg-[var(--bs-surface)] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-7 py-4.5 border-b border-[var(--bs-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-violet-600" />
            <div>
              <h2 className="text-base font-bold">Assistant Intelligent Éditorial &amp; Graphique</h2>
              <p className="text-xs text-[var(--bs-muted)] mt-0.5">
                L’IA propose et prévisualise toujours ses suggestions : aucune modification silencieuse du livre.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {AI_ACTIONS.map((a) => (
              <button
                key={a.id}
                onClick={() => setAction(a.id)}
                className={`p-2 rounded-lg border text-left transition ${
                  action === a.id
                    ? 'border-violet-600 bg-violet-50 text-violet-800 dark:bg-violet-950/40 dark:text-violet-200 font-bold'
                    : 'border-[var(--bs-border)] hover:border-violet-400'
                }`}
              >
                <div className="text-[9px] uppercase opacity-70">{a.group}</div>
                <div className="leading-snug mt-0.5">{a.label}</div>
              </button>
            ))}
          </div>

          <label className="block">
            <span className="font-semibold block mb-1">
              Texte source, thème du schéma ou consigne
            </span>
            <textarea
              rows={4}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Collez un passage ou décrivez l’idée à développer / illustrer…"
              className="w-full px-3 py-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] outline-none focus:ring-2 focus:ring-violet-500/40"
            />
          </label>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[var(--bs-muted)]">
              {preferences.aiEndpoint && preferences.aiApiKey
                ? `Modèle externe configuré : ${preferences.aiModel || 'OpenAI-compatible'}`
                : 'Mode moteur éditorial local actif (connecteur LLM optionnel dans Préférences)'}
            </span>
            <button
              onClick={() => void handleRun()}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold flex items-center gap-1.5"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
              Générer une proposition
            </button>
          </div>

          {proposal && (
            <div className="rounded-xl border border-violet-300 dark:border-violet-800 bg-violet-50/40 dark:bg-violet-950/20 p-4 space-y-3">
              <div>
                <div className="font-bold text-sm text-violet-800 dark:text-violet-200">{proposal.title}</div>
                <div className="text-[11px] text-[var(--bs-muted)]">{proposal.explanation}</div>
              </div>

              {proposal.suggestedIllustrationDataUrl ? (
                <img
                  src={proposal.suggestedIllustrationDataUrl}
                  alt="Aperçu illustration IA"
                  className="w-full max-h-64 object-contain rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <textarea
                  rows={6}
                  value={editedText}
                  onChange={(e) => setEditedText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs leading-relaxed"
                />
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setProposal(null)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--bs-border)] font-semibold"
                >
                  Refuser
                </button>
                <button
                  onClick={handleAccept}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" /> Accepter et appliquer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
