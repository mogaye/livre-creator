import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  Clock,
  Copy,
  Edit3,
  FilePlus2,
  FileText,
  FolderOpen,
  GraduationCap,
  Grid,
  HardDrive,
  Heart,
  Layers,
  List,
  Maximize,
  Minimize,
  MoreVertical,
  Newspaper,
  NotebookPen,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BookDocument, ProjectCategory, ProjectStatus } from '../../core/model/types';
import { createPureBlankDocument } from '../../core/model/defaults';
import { paginateDocument } from '../../core/layout/paginator';
import { importFileToDocument } from '../../core/import/documentImporter';
import {
  formatRelativeSaveTime,
  getUnfinishedProjects,
  selectResumeCandidate,
} from '../../core/storage/draftRecovery';
import { PROJECT_CATEGORIES, PROJECT_TEMPLATES } from '../../core/templates/templates';
import { useBookStudio } from '../../state/useBookStudio';
import { useFullscreen } from '../components/useFullscreen';
import { NewProjectModal } from '../modals/NewProjectModal';

const STATUS_LABELS: Record<ProjectStatus, { label: string; cls: string }> = {
  draft: { label: 'Brouillon', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  review: { label: 'En révision', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  ready: { label: 'Prêt à imprimer', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  archived: { label: 'Archivé', cls: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400' },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export const Dashboard: React.FC = () => {
  const {
    projects,
    storageInfo,
    libraryAssets,
    preferences,
    updatePreferences,
    openProject,
    resumeProject,
    dismissResumeBanner,
    activeSessionMeta,
    recoveredDraftProjectId,
    createNewProject,
    duplicateProject,
    renameProject,
    updateProjectStatus,
    toggleProjectFavorite,
    toggleProjectShared,
    removeProject,
    showToast,
  } = useBookStudio();

  const [showNewModal, setShowNewModal] = useState(false);
  const [initialCategory, setInitialCategory] = useState<ProjectCategory | 'all'>('all');
  const [filterTab, setFilterTab] = useState<'all' | 'unfinished' | 'recent' | 'favorites' | 'shared' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'type'>('date');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen(showToast);

  const layoutStats = useMemo(() => {
    const map: Record<string, { pages: number; words: number }> = {};
    for (const p of projects) {
      const res = paginateDocument(p);
      map[p.id] = { pages: res.pages.length, words: res.wordCount };
    }
    return map;
  }, [projects]);

  const pageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [id, st] of Object.entries(layoutStats)) {
      map[id] = st.pages;
    }
    return map;
  }, [layoutStats]);

  const unfinishedProjects = useMemo(() => getUnfinishedProjects(projects), [projects]);

  const resumeCandidate = useMemo(
    () => selectResumeCandidate(projects, activeSessionMeta, recoveredDraftProjectId),
    [projects, activeSessionMeta, recoveredDraftProjectId]
  );

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (filterTab === 'archived') {
        if (p.status !== 'archived') return false;
      } else if (p.status === 'archived') {
        return false;
      }
      if (filterTab === 'unfinished' && p.status !== 'draft' && p.status !== 'review') return false;
      if (filterTab === 'favorites' && !p.isFavorite) return false;
      if (filterTab === 'shared' && !p.isShared) return false;
      if (q) {
        const catLabel = PROJECT_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
        const hit =
          p.title.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          catLabel.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      if (sortBy === 'name') return a.title.localeCompare(b.title, 'fr');
      if (sortBy === 'type') return a.category.localeCompare(b.category, 'fr');
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return filterTab === 'recent' ? sorted.slice(0, 6) : sorted;
  }, [projects, filterTab, searchQuery, sortBy]);

  const handleQuickTemplate = async (templateId: string) => {
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    await createNewProject(tpl.build());
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await importFileToDocument(file);
      if (res.warnings.length > 0) {
        showToast(`Importé avec ${res.warnings.length} avertissement(s) de conversion`);
      } else {
        showToast(`Document « ${res.document.title} » importé (${res.importedStats.blocks} blocs)`);
      }
      await createNewProject(res.document);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de l’importation');
    } finally {
      e.target.value = '';
    }
  };

  const commitRename = async (p: BookDocument) => {
    if (renameValue.trim()) {
      await renameProject(p.id, renameValue.trim());
    }
    setRenamingId(null);
  };

  const quickActions = [
    { label: 'Nouveau livre', sub: 'Roman / Essai', icon: BookOpen, color: 'from-blue-600 to-indigo-600', onClick: () => { setInitialCategory('litterature'); setShowNewModal(true); } },
    { label: 'Manuel scolaire', sub: 'Cours & exercices', icon: GraduationCap, color: 'from-indigo-600 to-violet-600', onClick: () => void handleQuickTemplate('math-textbook') },
    { label: 'Cahier d’exercices', sub: 'Fiches & corrigés', icon: NotebookPen, color: 'from-amber-500 to-orange-600', onClick: () => void handleQuickTemplate('workbook') },
    { label: 'Magazine', sub: '2 colonnes éditorial', icon: Newspaper, color: 'from-rose-600 to-red-600', onClick: () => void handleQuickTemplate('editorial-magazine') },
    { label: 'Guide pratique', sub: 'Pas-à-pas illustré', icon: Sparkles, color: 'from-emerald-600 to-teal-600', onClick: () => void handleQuickTemplate('practical-guide') },
    { label: 'Catalogue', sub: 'Fiches & tableaux', icon: Layers, color: 'from-purple-600 to-pink-600', onClick: () => { setInitialCategory('catalogues'); setShowNewModal(true); } },
    { label: 'Document vierge', sub: 'Feuille blanche pure', icon: FilePlus2, color: 'from-slate-600 to-slate-800', onClick: () => void createNewProject(createPureBlankDocument('Document vierge')) },
    { label: 'Importer fichier', sub: 'DOCX, PDF, TXT, CSV', icon: Upload, color: 'from-cyan-600 to-blue-700', onClick: () => fileInputRef.current?.click() },
  ];

  const storagePct = Math.min(100, Math.max(1, (storageInfo.usedBytes / Math.max(1, storageInfo.quotaBytes)) * 100));

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bs-bg)] text-[var(--bs-text)]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,.pdf,.txt,.md,.rtf,.csv,.json"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* En-tête Tableau de bord épuré */}
      <header className="sticky top-0 z-30 h-16 border-b border-[var(--bs-border)] bg-[var(--bs-surface)]/90 backdrop-blur-md px-6 lg:px-10 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
            B
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-none">BookStudio</h1>
            <p className="text-xs text-[var(--bs-muted)] mt-1">
              Studio d’édition &amp; PAO professionnel
            </p>
          </div>
        </div>

        {!isFullscreen && (
          <div className="flex-1 max-w-lg relative">
            <Search className="w-4 h-4 text-[var(--bs-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un livre, un auteur ou une catégorie…"
              className="w-full pl-11 pr-4 py-2.5 rounded-full border border-transparent bg-[var(--bs-surface-alt)] text-sm outline-none focus:bg-[var(--bs-surface)] focus:border-blue-500/40 focus:ring-4 focus:ring-blue-500/10 transition"
            />
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={
              isFullscreen
                ? 'Quitter le mode plein écran'
                : 'Passer en plein écran sans barre de recherche'
            }
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
              isFullscreen
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-[var(--bs-border)] bg-[var(--bs-surface)] hover:bg-[var(--bs-surface-alt)]'
            }`}
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
          </button>
          <button
            onClick={() => updatePreferences({ uiTheme: preferences.uiTheme === 'dark' ? 'light' : 'dark' })}
            className="px-3.5 py-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs font-medium hover:bg-[var(--bs-surface-alt)] whitespace-nowrap transition"
          >
            {preferences.uiTheme === 'dark' ? 'Mode clair' : 'Mode sombre'}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs font-semibold flex items-center gap-2 hover:border-blue-500/50 hover:bg-[var(--bs-surface-alt)] transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Importer
          </button>
          <button
            onClick={() => {
              setInitialCategory('all');
              setShowNewModal(true);
            }}
            className="px-4.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Nouveau projet
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-[1360px] w-full mx-auto px-6 lg:px-10 py-10 space-y-10">
        {/* Reprise du travail non achevé & sauvegarde automatique */}
        {resumeCandidate && (
          <section
            aria-label="Travail non achevé"
            className="rounded-2xl border border-blue-500/30 bg-gradient-to-r from-blue-50/90 via-[var(--bs-surface)] to-[var(--bs-surface)] dark:from-blue-950/35 dark:via-[var(--bs-surface)] dark:to-[var(--bs-surface)] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div
                style={{
                  backgroundColor: resumeCandidate.project.cover.bgColor || '#1E3A5F',
                  color: resumeCandidate.project.cover.textColor || '#FFFFFF',
                }}
                className="w-12 h-16 rounded-r-md rounded-l-xs shadow-md p-1.5 flex flex-col justify-between shrink-0 border-l-2 border-black/25"
              >
                <div
                  style={{ backgroundColor: resumeCandidate.project.cover.accentColor || '#F59E0B' }}
                  className="h-0.5 w-full rounded-full"
                />
                <div className="text-[7px] font-bold leading-tight line-clamp-3">
                  {resumeCandidate.project.title}
                </div>
                <div className="text-[6px] opacity-75 truncate">{resumeCandidate.project.author}</div>
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full ${
                      resumeCandidate.isRecoveredUnsaved
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-200'
                    }`}
                  >
                    {resumeCandidate.isRecoveredUnsaved ? (
                      <>
                        <RotateCcw className="w-3 h-3" /> Brouillon récupéré automatiquement
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3" /> Travail non achevé
                      </>
                    )}
                  </span>
                  <span className="text-xs text-[var(--bs-muted)]">
                    Sauvegardé {formatRelativeSaveTime(resumeCandidate.lastSavedAt)}
                  </span>
                </div>

                <h2 className="text-base font-bold truncate">{resumeCandidate.project.title}</h2>
                <p className="text-xs text-[var(--bs-muted)]">
                  Page {resumeCandidate.pageIndex + 1} / {layoutStats[resumeCandidate.project.id]?.pages ?? 1} ·{' '}
                  {layoutStats[resumeCandidate.project.id]?.words ?? 0} mots ·{' '}
                  {PROJECT_CATEGORIES.find((c) => c.id === resumeCandidate.project.category)?.label ??
                    resumeCandidate.project.category}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => resumeProject(resumeCandidate.project, resumeCandidate.pageIndex)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Reprendre (Page {resumeCandidate.pageIndex + 1})
              </button>
              <button
                type="button"
                onClick={dismissResumeBanner}
                title="Masquer la reprise du travail en cours"
                aria-label="Masquer la reprise du travail en cours"
                className="p-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* Actions rapides de création */}
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Démarrer une création</h2>
              <p className="text-xs text-[var(--bs-muted)] mt-1">
                Choisissez un format d’ouvrage prêt à composer ou partez d’une page blanche.
              </p>
            </div>
            <span className="text-xs text-[var(--bs-muted)] px-3 py-1 rounded-full bg-[var(--bs-surface)] border border-[var(--bs-border)]">
              Bibliothèque personnelle : {libraryAssets.length} élément(s)
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  onClick={act.onClick}
                  className="group text-left p-4 rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500/50 hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center gap-3.5"
                >
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${act.color} text-white flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight truncate">{act.label}</div>
                    <div className="text-xs text-[var(--bs-muted)] mt-1 truncate">{act.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Modèles recommandés */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight">Modèles recommandés</h2>
            <button
              onClick={() => {
                setInitialCategory('all');
                setShowNewModal(true);
              }}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition"
            >
              Explorer les 12 catégories →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PROJECT_TEMPLATES.slice(1, 5).map((tpl) => (
              <div
                key={tpl.id}
                onClick={() => void handleQuickTemplate(tpl.id)}
                className="cursor-pointer rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface)] p-5 hover:border-blue-500/50 hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 mb-2.5">
                    {tpl.badge}
                  </span>
                  <h3 className="text-sm font-bold leading-snug">{tpl.name}</h3>
                  <p className="text-xs text-[var(--bs-muted)] mt-1.5 line-clamp-2 leading-relaxed">{tpl.description}</p>
                </div>
                <div className="text-xs font-semibold text-blue-600">Utiliser ce modèle →</div>
              </div>
            ))}
          </div>
        </section>

        {/* Projets & Bibliothèque */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 bg-[var(--bs-surface)] p-1.5 rounded-2xl border border-[var(--bs-border)]">
              {(
                [
                  ['all', 'Tous les projets'],
                  ['unfinished', `En cours (${unfinishedProjects.length})`],
                  ['recent', 'Récents'],
                  ['favorites', 'Favoris'],
                  ['shared', 'Partagés'],
                  ['archived', 'Archivés'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  onClick={() => setFilterTab(id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    filterTab === id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface-alt)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {/* Espace de stockage */}
              <div className="hidden md:flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs">
                <HardDrive className="w-3.5 h-3.5 text-blue-600" />
                <span className="text-[var(--bs-muted)]">Stockage :</span>
                <span className="font-semibold">{formatBytes(storageInfo.usedBytes)}</span>
                <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600" style={{ width: `${storagePct}%` }} />
                </div>
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'date' | 'name' | 'type')}
                className="px-3.5 py-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs font-medium outline-none"
              >
                <option value="date">Trier : Dernière modification</option>
                <option value="name">Trier : Titre (A-Z)</option>
                <option value="type">Trier : Type de document</option>
              </select>

              <div className="flex items-center border border-[var(--bs-border)] rounded-xl bg-[var(--bs-surface)] p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  title="Vue grille"
                  className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-[var(--bs-muted)]'}`}
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  title="Vue liste"
                  className={`p-1.5 rounded-lg ${viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-[var(--bs-muted)]'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--bs-border)] bg-[var(--bs-surface)] p-16 text-center">
              <FileText className="w-10 h-10 text-[var(--bs-muted)] mx-auto mb-3 opacity-50" />
              <p className="text-sm font-semibold">Aucun projet dans cette vue</p>
              <p className="text-xs text-[var(--bs-muted)] mt-1.5">
                Créez un nouveau livre, utilisez un modèle ou importez un document Word/PDF.
              </p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProjects.map((p) => {
                const statusInfo = STATUS_LABELS[p.status];
                const catName = PROJECT_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
                const pages = pageCounts[p.id] ?? 1;
                return (
                  <div
                    key={p.id}
                    className="group relative rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface)] overflow-hidden hover:border-blue-500/50 hover:-translate-y-0.5 hover:shadow-lg transition-all flex flex-col"
                  >
                    {/* Miniature couverture dynamique */}
                    <div
                      onClick={() => openProject(p)}
                      className="cursor-pointer h-52 p-6 flex items-center justify-center bg-[var(--bs-surface-alt)]/75 relative"
                    >
                      <div
                        style={{ backgroundColor: p.cover.bgColor || '#1E3A5F', color: p.cover.textColor || '#FFFFFF' }}
                        className="w-32 h-42 rounded-r-lg rounded-l-xs shadow-xl p-3 flex flex-col justify-between relative overflow-hidden border-l-4 border-black/20 group-hover:scale-[1.04] transition-transform"
                      >
                        <div
                          style={{ backgroundColor: p.cover.accentColor || '#F59E0B' }}
                          className="h-1 w-full rounded-full opacity-90"
                        />
                        <div className="my-auto">
                          <div className="text-[11px] font-bold leading-snug line-clamp-3">{p.title}</div>
                          <div className="text-[8.5px] opacity-75 mt-1.5 truncate">{p.author}</div>
                        </div>
                        <div className="text-[7px] uppercase tracking-wider opacity-70 truncate">
                          {p.cover.publisher}
                        </div>
                      </div>

                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          void toggleProjectFavorite(p.id);
                        }}
                        title="Ajouter aux favoris"
                        className={`absolute top-3 left-3 p-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 shadow-xs hover:scale-110 transition ${
                          p.isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            p.isFavorite ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                          }`}
                        />
                      </button>

                      <div className="absolute top-3 right-3 flex items-center gap-1">
                        {p.isShared && (
                          <span
                            title="Projet partagé"
                            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200"
                          >
                            <Share2 className="w-2.5 h-2.5" /> Partagé
                          </span>
                        )}
                        <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${statusInfo.cls}`}>
                          {statusInfo.label}
                        </span>
                      </div>
                    </div>

                    {/* Détails projet */}
                    <div className="p-4.5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        {renamingId === p.id ? (
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onBlur={() => void commitRename(p)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void commitRename(p);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            className="w-full px-2.5 py-1 text-sm font-bold border border-blue-500 rounded-lg bg-[var(--bs-surface-alt)] outline-none"
                          />
                        ) : (
                          <h3
                            onClick={() => openProject(p)}
                            className="text-sm font-bold truncate cursor-pointer hover:text-blue-600 transition"
                          >
                            {p.title}
                          </h3>
                        )}
                        <div className="text-xs text-[var(--bs-muted)] mt-1 flex items-center justify-between">
                          <span className="truncate">{catName}</span>
                          <span className="font-medium shrink-0 ml-2">{pages} page{pages > 1 ? 's' : ''}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-[var(--bs-border)] text-[11px] text-[var(--bs-muted)]">
                        <span>Modifié {new Date(p.updatedAt).toLocaleDateString('fr-FR')}</span>
                        <div className="relative flex items-center gap-1.5">
                          <button
                            onClick={() => openProject(p)}
                            className="px-3 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold hover:bg-blue-600 hover:text-white transition"
                          >
                            Ouvrir
                          </button>
                          <button
                            onClick={() => setOpenMenuId(openMenuId === p.id ? null : p.id)}
                            className="p-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {openMenuId === p.id && (
                            <div
                              onMouseLeave={() => setOpenMenuId(null)}
                              className="absolute right-0 bottom-8 z-40 w-48 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] shadow-xl py-1 text-xs"
                            >
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openProject(p);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                              >
                                <FolderOpen className="w-3.5 h-3.5" /> Ouvrir
                              </button>
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setRenamingId(p.id);
                                  setRenameValue(p.title);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Renommer
                              </button>
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void duplicateProject(p);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                              >
                                <Copy className="w-3.5 h-3.5" /> Dupliquer
                              </button>
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void toggleProjectShared(p.id);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                              >
                                <Share2 className="w-3.5 h-3.5" /> {p.isShared ? 'Retirer du partage' : 'Partager'}
                              </button>
                              <div className="px-3 py-1 border-y border-[var(--bs-border)] my-0.5 space-y-1">
                                <div className="text-[10px] font-bold uppercase text-[var(--bs-muted)]">Statut</div>
                                <select
                                  aria-label={`Statut de ${p.title}`}
                                  value={p.status}
                                  onClick={(ev) => ev.stopPropagation()}
                                  onChange={(ev) => {
                                    setOpenMenuId(null);
                                    void updateProjectStatus(p.id, ev.target.value as ProjectStatus);
                                  }}
                                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                                >
                                  <option value="draft">Brouillon</option>
                                  <option value="review">En révision</option>
                                  <option value="ready">Prêt à imprimer</option>
                                  <option value="archived">Archivé</option>
                                </select>
                              </div>
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void updateProjectStatus(p.id, p.status === 'archived' ? 'draft' : 'archived');
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                              >
                                <Archive className="w-3.5 h-3.5" /> {p.status === 'archived' ? 'Restaurer' : 'Archiver'}
                              </button>
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void removeProject(p.id);
                                }}
                                className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Supprimer
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bs-surface-alt)] border-b border-[var(--bs-border)] text-[var(--bs-muted)] uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Document</th>
                    <th className="py-2.5 px-4">Catégorie</th>
                    <th className="py-2.5 px-4">Pages</th>
                    <th className="py-2.5 px-4">Statut</th>
                    <th className="py-2.5 px-4">Modifié</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.map((p) => {
                    const catName = PROJECT_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
                    return (
                      <tr key={p.id} className="border-b border-[var(--bs-border)] last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-bold">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={p.isFavorite ? `Retirer ${p.title} des favoris` : `Ajouter ${p.title} aux favoris`}
                              onClick={() => void toggleProjectFavorite(p.id)}
                              className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/70"
                            >
                              <Heart className={`w-3.5 h-3.5 ${p.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
                            </button>
                            {renamingId === p.id ? (
                              <input
                                autoFocus
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onBlur={() => void commitRename(p)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void commitRename(p);
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                className="px-2 py-0.5 text-xs font-bold border border-blue-500 rounded bg-[var(--bs-surface-alt)] outline-none"
                              />
                            ) : (
                              <button type="button" onClick={() => openProject(p)} className="hover:text-blue-600 text-left">
                                {p.title}
                              </button>
                            )}
                            {p.isShared && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200">
                                Partagé
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-[var(--bs-muted)]">{catName}</td>
                        <td className="py-2.5 px-4">{pageCounts[p.id] ?? 1}</td>
                        <td className="py-2.5 px-4">
                          <select
                            aria-label={`Statut de ${p.title}`}
                            value={p.status}
                            onChange={(e) => void updateProjectStatus(p.id, e.target.value as ProjectStatus)}
                            className="px-2 py-0.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px] font-semibold"
                          >
                            <option value="draft">Brouillon</option>
                            <option value="review">En révision</option>
                            <option value="ready">Prêt à imprimer</option>
                            <option value="archived">Archivé</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-4 text-[var(--bs-muted)]">
                          {new Date(p.updatedAt).toLocaleDateString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                          <button type="button" onClick={() => openProject(p)} className="text-blue-600 font-semibold hover:underline">
                            Ouvrir
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(p.id);
                              setRenameValue(p.title);
                            }}
                            className="text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
                          >
                            Renommer
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleProjectShared(p.id)}
                            className={p.isShared ? 'text-indigo-600 font-semibold hover:underline' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'}
                          >
                            {p.isShared ? 'Privé' : 'Partager'}
                          </button>
                          <button type="button" onClick={() => void duplicateProject(p)} className="text-[var(--bs-muted)] hover:text-[var(--bs-text)]">
                            Dupliquer
                          </button>
                          <button
                            type="button"
                            onClick={() => void updateProjectStatus(p.id, p.status === 'archived' ? 'draft' : 'archived')}
                            className="text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
                          >
                            {p.status === 'archived' ? 'Restaurer' : 'Archiver'}
                          </button>
                          <button type="button" onClick={() => void removeProject(p.id)} className="text-rose-600 hover:underline">
                            Supprimer
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {showNewModal && (
        <NewProjectModal
          initialCategory={initialCategory}
          onClose={() => setShowNewModal(false)}
          onImportClick={() => {
            setShowNewModal(false);
            fileInputRef.current?.click();
          }}
        />
      )}
    </div>
  );
};
