import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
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
  MoreVertical,
  Newspaper,
  NotebookPen,
  Plus,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BookDocument, ProjectCategory, ProjectStatus } from '../../core/model/types';
import { createBlankDocument } from '../../core/model/defaults';
import { paginateDocument } from '../../core/layout/paginator';
import { importFileToDocument } from '../../core/import/documentImporter';
import { PROJECT_CATEGORIES, PROJECT_TEMPLATES } from '../../core/templates/templates';
import { useBookStudio } from '../../state/useBookStudio';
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
    createNewProject,
    duplicateProject,
    renameProject,
    updateProjectStatus,
    toggleProjectFavorite,
    removeProject,
    showToast,
  } = useBookStudio();

  const [showNewModal, setShowNewModal] = useState(false);
  const [initialCategory, setInitialCategory] = useState<ProjectCategory | 'all'>('all');
  const [filterTab, setFilterTab] = useState<'all' | 'recent' | 'favorites' | 'shared' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'type'>('date');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of projects) {
      map[p.id] = paginateDocument(p).pages.length;
    }
    return map;
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (filterTab === 'archived') {
        if (p.status !== 'archived') return false;
      } else if (p.status === 'archived') {
        return false;
      }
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
    { label: 'Document vierge', sub: 'A4 personnalisable', icon: FilePlus2, color: 'from-slate-600 to-slate-800', onClick: () => void createNewProject(createBlankDocument('Document sans titre')) },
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

      {/* En-tête Tableau de bord */}
      <header className="sticky top-0 z-30 border-b border-[var(--bs-border)] bg-[var(--bs-surface)]/95 backdrop-blur px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-bold text-lg shadow-sm">
            B
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight leading-none">BookStudio</h1>
            <p className="text-xs text-[var(--bs-muted)] mt-0.5">
              Atelier professionnel de création de livres, manuels &amp; PAO
            </p>
          </div>
        </div>

        <div className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-[var(--bs-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un projet, un auteur ou un type…"
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => updatePreferences({ uiTheme: preferences.uiTheme === 'dark' ? 'light' : 'dark' })}
            className="px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs font-medium hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition"
          >
            {preferences.uiTheme === 'dark' ? 'Mode clair' : 'Mode sombre'}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs font-semibold flex items-center gap-1.5 hover:border-blue-500 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Importer
          </button>
          <button
            onClick={() => {
              setInitialCategory('all');
              setShowNewModal(true);
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Nouveau projet
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 space-y-8">
        {/* Actions rapides de création */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--bs-muted)]">
              Démarrer une création
            </h2>
            <span className="text-xs text-[var(--bs-muted)]">
              Bibliothèque personnelle : {libraryAssets.length} élément(s)
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  onClick={act.onClick}
                  className="group text-left p-3 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500/60 hover:shadow-md transition flex flex-col gap-2"
                >
                  <div
                    className={`w-9 h-9 rounded-lg bg-gradient-to-br ${act.color} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition`}
                  >
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">{act.label}</div>
                    <div className="text-[11px] text-[var(--bs-muted)] mt-0.5 truncate">{act.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Modèles recommandés */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--bs-muted)]">
              Modèles recommandés
            </h2>
            <button
              onClick={() => {
                setInitialCategory('all');
                setShowNewModal(true);
              }}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Explorer les 12 catégories →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {PROJECT_TEMPLATES.slice(1, 5).map((tpl) => (
              <div
                key={tpl.id}
                onClick={() => void handleQuickTemplate(tpl.id)}
                className="cursor-pointer rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] p-4 hover:border-blue-500 hover:shadow-md transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 mb-1.5">
                      {tpl.badge}
                    </span>
                    <h3 className="text-sm font-bold leading-snug">{tpl.name}</h3>
                  </div>
                </div>
                <p className="text-xs text-[var(--bs-muted)] line-clamp-2">{tpl.description}</p>
                <div className="text-xs font-semibold text-blue-600">Utiliser ce modèle →</div>
              </div>
            ))}
          </div>
        </section>

        {/* Projets & Bibliothèque */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 bg-[var(--bs-surface)] p-1 rounded-xl border border-[var(--bs-border)]">
              {(
                [
                  ['all', 'Tous les projets'],
                  ['recent', 'Récents'],
                  ['favorites', 'Favoris'],
                  ['shared', 'Partagés'],
                  ['archived', 'Archivés'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  onClick={() => setFilterTab(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    filterTab === id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {/* Espace de stockage */}
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs">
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
                className="px-3 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs font-medium outline-none"
              >
                <option value="date">Trier : Dernière modification</option>
                <option value="name">Trier : Titre (A-Z)</option>
                <option value="type">Trier : Type de document</option>
              </select>

              <div className="flex items-center border border-[var(--bs-border)] rounded-lg bg-[var(--bs-surface)] p-0.5">
                <button
                  onClick={() => setViewMode('grid')}
                  title="Vue grille"
                  className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-[var(--bs-muted)]'}`}
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  title="Vue liste"
                  className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-[var(--bs-muted)]'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--bs-border)] bg-[var(--bs-surface)] p-12 text-center">
              <FileText className="w-10 h-10 text-[var(--bs-muted)] mx-auto mb-3 opacity-60" />
              <p className="text-sm font-semibold">Aucun projet dans cette vue</p>
              <p className="text-xs text-[var(--bs-muted)] mt-1">
                Créez un nouveau livre, utilisez un modèle ou importez un document Word/PDF.
              </p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProjects.map((p) => {
                const statusInfo = STATUS_LABELS[p.status];
                const catName = PROJECT_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
                const pages = pageCounts[p.id] ?? 1;
                return (
                  <div
                    key={p.id}
                    className="group relative rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface)] overflow-hidden hover:border-blue-500/70 hover:shadow-lg transition flex flex-col"
                  >
                    {/* Miniature couverture dynamique */}
                    <div
                      onClick={() => openProject(p)}
                      className="cursor-pointer h-44 p-4 flex items-center justify-center bg-slate-100 dark:bg-slate-800/60 relative"
                    >
                      <div
                        style={{ backgroundColor: p.cover.bgColor || '#1E3A5F', color: p.cover.textColor || '#FFFFFF' }}
                        className="w-28 h-38 rounded-r-md rounded-l-xs shadow-lg p-2.5 flex flex-col justify-between relative overflow-hidden border-l-4 border-black/20 group-hover:scale-[1.03] transition"
                      >
                        <div
                          style={{ backgroundColor: p.cover.accentColor || '#F59E0B' }}
                          className="h-1 w-full rounded-full opacity-90"
                        />
                        <div className="my-auto">
                          <div className="text-[10px] font-bold leading-tight line-clamp-3">{p.title}</div>
                          <div className="text-[8px] opacity-75 mt-1 truncate">{p.author}</div>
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
                        className="absolute top-2.5 left-2.5 p-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 shadow-xs hover:scale-110 transition"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            p.isFavorite ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                          }`}
                        />
                      </button>

                      <span className={`absolute top-2.5 right-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusInfo.cls}`}>
                        {statusInfo.label}
                      </span>
                    </div>

                    {/* Détails projet */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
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
                            className="w-full px-2 py-1 text-sm font-bold border border-blue-500 rounded bg-[var(--bs-surface-alt)] outline-none"
                          />
                        ) : (
                          <h3
                            onClick={() => openProject(p)}
                            className="text-sm font-bold truncate cursor-pointer hover:text-blue-600"
                          >
                            {p.title}
                          </h3>
                        )}
                        <div className="text-[11px] text-[var(--bs-muted)] mt-0.5 flex items-center justify-between">
                          <span className="truncate">{catName}</span>
                          <span className="font-semibold shrink-0 ml-2">{pages} page{pages > 1 ? 's' : ''}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--bs-border)] text-[11px] text-[var(--bs-muted)]">
                        <span>Modifié {new Date(p.updatedAt).toLocaleDateString('fr-FR')}</span>
                        <div className="relative flex items-center gap-1">
                          <button
                            onClick={() => openProject(p)}
                            className="px-2 py-1 rounded bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 font-semibold hover:bg-blue-600 hover:text-white transition"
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
                              className="absolute right-0 bottom-8 z-40 w-44 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] shadow-xl py-1 text-xs"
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
            <div className="rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] overflow-hidden">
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
                    const statusInfo = STATUS_LABELS[p.status];
                    const catName = PROJECT_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
                    return (
                      <tr key={p.id} className="border-b border-[var(--bs-border)] last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-bold">
                          <button onClick={() => openProject(p)} className="hover:text-blue-600 flex items-center gap-2">
                            <Heart className={`w-3.5 h-3.5 ${p.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-slate-300'}`} />
                            {p.title}
                          </button>
                        </td>
                        <td className="py-2.5 px-4 text-[var(--bs-muted)]">{catName}</td>
                        <td className="py-2.5 px-4">{pageCounts[p.id] ?? 1}</td>
                        <td className="py-2.5 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusInfo.cls}`}>
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-[var(--bs-muted)]">
                          {new Date(p.updatedAt).toLocaleDateString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-4 text-right space-x-1.5">
                          <button onClick={() => openProject(p)} className="text-blue-600 font-semibold hover:underline">
                            Ouvrir
                          </button>
                          <button onClick={() => void duplicateProject(p)} className="text-[var(--bs-muted)] hover:text-[var(--bs-text)]">
                            Dupliquer
                          </button>
                          <button onClick={() => void removeProject(p.id)} className="text-rose-600 hover:underline">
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

void Share2;
