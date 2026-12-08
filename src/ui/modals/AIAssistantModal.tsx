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
    bookProfile,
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

  const visibleActions = bookProfile.aiActions
    .map((id) => {
      const base = AI_ACTIONS.find((a) => a.id === id);
      if (!base) return null;
      return {
        ...base,
        label: bookProfile.aiActionLabels[id] ?? base.label,
      };
    })
    .filter((a): a is { id: AIActionType; label: string; group: 'Rédaction' | 'Éditorial' | 'Graphique' } => Boolean(a));

  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId);
  const initialSource = selectedBlock ? getPlainTextFromRuns(selectedBlock.runs) : doc.title;

  const [action, setAction] = useState<AIActionType>(() => visibleActions[0]?.id ?? 'develop');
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

  const activeMeta = visibleActions.find((a) => a.id === action) ?? visibleActions[0];

  return (
    <div className="fixed inset-0 z-50 bs-win-backdrop flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-[9px] bs-win-shell flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 bs-win-header flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[7px] bs-win-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Assistant Intelligent Éditorial &amp; Graphique</h2>
              <p className="text-[11px] text-[var(--bs-muted)] truncate">
                {bookProfile.workspaceLabel} — prévisualisation systématique avant toute insertion dans le livre
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 rounded-[6px] bs-win-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 text-xs space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Colonne gauche modèle Image 3 : Consigne, contexte & bouton d'action */}
            <div className="lg:col-span-5 space-y-4">
              <div>
                <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                  {activeMeta?.group ?? 'Action IA'}
                </div>
                <h3 className="text-base font-bold mt-0.5">{activeMeta?.label}</h3>
                <p className="text-[11px] text-[var(--bs-muted)] mt-1 leading-relaxed">
                  {preferences.aiEndpoint && preferences.aiApiKey
                    ? `Modèle externe configuré : ${preferences.aiModel || 'OpenAI-compatible'}`
                    : 'Moteur éditorial local actif — ajustez le texte ci-dessous puis validez.'}
                </p>
              </div>

              <label className="block">
                <span className="font-semibold block mb-1.5">
                  Texte source, thème du schéma ou consigne
                </span>
                <textarea
                  rows={5}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="Collez un passage ou décrivez l’idée à développer / illustrer…"
                  className="w-full px-3.5 py-2.5 rounded-[7px] bs-win-inset outline-none focus:ring-2 focus:ring-blue-500/35 resize-none leading-relaxed"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleRun()}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-[6px] bs-win-primary font-semibold flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                Générer une proposition
              </button>
            </div>

            {/* Colonne droite modèle Image 3 : Grille matricielle avec tuile sélectionnée surélevée 3D */}
            <div className="lg:col-span-7">
              <div className="bs-win-matrix grid grid-cols-2 sm:grid-cols-3 gap-px p-px">
                {visibleActions.map((a) => {
                  const selected = action === a.id;
                  return (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => setAction(a.id)}
                      className={`p-4 min-h-[92px] flex flex-col items-center justify-center text-center gap-1.5 transition ${
                        selected ? 'bs-win-tile-active' : 'bs-win-tile'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider ${
                          selected ? 'text-blue-100' : 'text-[var(--bs-muted)]'
                        }`}
                      >
                        {a.group}
                      </span>
                      <div className="text-xs font-bold leading-snug">{a.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {proposal && (
            <div className="bs-win-card rounded-[8px] p-5 space-y-3">
              <div>
                <div className="font-bold text-sm text-blue-700 dark:text-blue-300">{proposal.title}</div>
                <div className="text-[11px] text-[var(--bs-muted)] mt-0.5">{proposal.explanation}</div>
              </div>

              {proposal.suggestedIllustrationDataUrl ? (
                <img
                  src={proposal.suggestedIllustrationDataUrl}
                  alt="Aperçu illustration IA"
                  className="w-full max-h-64 object-contain rounded-[7px] border border-[var(--bs-border)] bg-white"
                />
              ) : (
                <textarea
                  rows={6}
                  value={editedText}
                  onChange={(e) => setEditedText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-[7px] bs-win-inset text-xs leading-relaxed outline-none"
                />
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProposal(null)}
                  className="px-4 py-2 rounded-[6px] bs-win-btn font-semibold"
                >
                  Refuser
                </button>
                <button
                  type="button"
                  onClick={handleAccept}
                  className="px-4 py-2 rounded-[6px] bs-win-primary font-semibold flex items-center gap-1.5"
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
