import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowRight,
  Atom,
  Award,
  BarChart3,
  BookHeart,
  BookMarked,
  BookOpen,
  Briefcase,
  Calculator,
  Camera,
  Clapperboard,
  Clock,
  Code2,
  Compass,
  Copy,
  Cpu,
  Dumbbell,
  Edit3,
  Feather,
  FileText,
  Flame,
  FlaskConical,
  FolderOpen,
  Gamepad2,
  Gavel,
  Globe,
  GraduationCap,
  Grid,
  Hammer,
  Headphones,
  Heart,
  HeartHandshake,
  HeartPulse,
  History,
  Home,
  Image,
  Landmark,
  Languages,
  Layers,
  Library,
  Lightbulb,
  List,
  type LucideIcon,
  Map,
  Maximize,
  Mic,
  Microscope,
  Minimize,
  Moon,
  MoreHorizontal,
  Mountain,
  Music,
  Newspaper,
  NotebookPen,
  Palette,
  PenTool,
  Plane,
  Play,
  Plus,
  Puzzle,
  QrCode,
  Quote,
  Scale,
  ScrollText,
  Search,
  Shapes,
  Share2,
  Shield,
  Smile,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  Users,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import type { BookDocument, ProjectCategory, ProjectStatus } from '../../core/model/types';
import {
  BOOK_TYPES_CATALOG,
  formatBookTypeTickerLabel,
  type BookTypeCatalogEntry,
  type BookTypeIconKey,
} from '../../core/editorial/bookTypesCatalog';
import { PAGE_FORMATS } from '../../core/layout/units';
import { paginateDocument } from '../../core/layout/paginator';
import { importFileToDocument } from '../../core/import/documentImporter';
import {
  formatRelativeSaveTime,
  getUnfinishedProjects,
  selectResumeCandidate,
} from '../../core/storage/draftRecovery';
import { PROJECT_CATEGORIES, PROJECT_TEMPLATES, TEXTBOOK_MODEL_SPECS } from '../../core/templates/templates';
import { useBookStudio } from '../../state/useBookStudio';
import { useFullscreen } from '../components/useFullscreen';
import { NewProjectModal } from '../modals/NewProjectModal';
import { AiBookCreatorSection } from '../../features/ai-book-creator/pages/AiBookCreatorSection';
const MOMO_BACKDROP_SRC = '/assets/aistudio/momo_liquid_glass_bg.jpg';

const BOOK_TYPE_ICON_MAP: Record<BookTypeIconKey, LucideIcon> = {
  Activity,
  Atom,
  Award,
  BarChart3,
  BookHeart,
  BookMarked,
  BookOpen,
  Briefcase,
  Calculator,
  Camera,
  Clapperboard,
  Clock,
  Code2,
  Compass,
  Cpu,
  Dumbbell,
  Feather,
  FileText,
  Flame,
  FlaskConical,
  Gamepad2,
  Gavel,
  Globe,
  GraduationCap,
  Hammer,
  Headphones,
  Heart,
  HeartHandshake,
  HeartPulse,
  History,
  Home,
  Image,
  Landmark,
  Languages,
  Layers,
  Library,
  Lightbulb,
  Map,
  Mic,
  Microscope,
  Mountain,
  Music,
  Newspaper,
  NotebookPen,
  Palette,
  PenTool,
  Plane,
  Puzzle,
  QrCode,
  Quote,
  Scale,
  ScrollText,
  Search,
  Shapes,
  Shield,
  Smile,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Utensils,
  Wrench,
};

const STATUS_META: Record<ProjectStatus, { label: string; textCls: string }> = {
  draft: {
    label: 'Brouillon',
    textCls: 'text-[var(--bs-muted)]',
  },
  review: {
    label: 'En révision',
    textCls: 'text-blue-600 dark:text-blue-300',
  },
  ready: {
    label: 'Prêt à imprimer',
    textCls: 'text-emerald-600 dark:text-emerald-300',
  },
  archived: {
    label: 'Archivé',
    textCls: 'text-[var(--bs-muted)]',
  },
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
  const [showModels, setShowModels] = useState(false);
  const [showAiCreator, setShowAiCreator] = useState(false);
  const [initialCategory, setInitialCategory] = useState<ProjectCategory | 'all'>('all');
  const [filterTab, setFilterTab] = useState<'all' | 'unfinished' | 'recent' | 'favorites' | 'shared' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'type'>('date');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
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

  const totalPages = useMemo(
    () => Object.values(layoutStats).reduce((acc, item) => acc + item.pages, 0),
    [layoutStats]
  );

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
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setIsImporting(true);
    showToast(`Importation de « ${file.name} »…`);
    try {
      const res = await importFileToDocument(file);
      await createNewProject(res.document);
      if (res.warnings.length > 0) {
        showToast(`Importé avec ${res.warnings.length} avertissement(s) : « ${res.document.title} »`);
      } else {
        showToast(`Document « ${res.document.title} » importé (${res.importedStats.blocks} blocs)`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de l’importation');
    } finally {
      setIsImporting(false);
      input.value = '';
    }
  };

  const commitRename = async (p: BookDocument) => {
    if (renameValue.trim()) {
      await renameProject(p.id, renameValue.trim());
    }
    setRenamingId(null);
  };

  const shuffledBookTypes = useMemo<BookTypeCatalogEntry[]>(() => {
    const arr = [...BOOK_TYPES_CATALOG];
    // Mélange déterministe (Fisher-Yates) pour varier les genres, icônes et couleurs dès l'affichage
    let seed = 20261204;
    for (let i = arr.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, []);

  const storagePct = Math.min(100, Math.max(2, (storageInfo.usedBytes / Math.max(1, storageInfo.quotaBytes)) * 100));

  const focusSearchField = () => {
    const desktop = searchInputRef.current;
    const mobile = mobileSearchInputRef.current;
    const target = desktop && desktop.offsetParent !== null ? desktop : mobile || desktop;
    target?.focus();
    target?.select?.();
  };

  const handleProjectCardKeyDown = (e: React.KeyboardEvent<HTMLElement>, p: BookDocument) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openProject(p);
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      setRenamingId(p.id);
      setRenameValue(p.title);
      return;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      void removeProject(p.id);
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-project-card="true"]'));
      const idx = cards.indexOf(e.currentTarget);
      if (idx === -1) return;
      e.preventDefault();
      const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      const next = cards[Math.max(0, Math.min(cards.length - 1, idx + delta))];
      next?.focus();
    }
  };

  useEffect(() => {
    if (showNewModal) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      if (e.key === 'F11') {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'f')) {
        e.preventDefault();
        focusSearchField();
        return;
      }

      if (e.key === 'Escape') {
        if (openMenuId) {
          setOpenMenuId(null);
        } else if (renamingId) {
          setRenamingId(null);
        } else if (showModels) {
          setShowModels(false);
        } else if (searchQuery) {
          setSearchQuery('');
        } else if (isTyping) {
          target?.blur?.();
        }
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        focusSearchField();
        return;
      }
      if (k === 'n') {
        e.preventDefault();
        setInitialCategory('all');
        setShowNewModal(true);
        return;
      }
      if (k === 'm') {
        e.preventDefault();
        setShowModels((v) => !v);
        return;
      }
      if (k === 'i') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if (k === 'f') {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (k === 't') {
        e.preventDefault();
        updatePreferences({ uiTheme: preferences.uiTheme === 'dark' ? 'light' : 'dark' });
        return;
      }
      if (k === 'v') {
        e.preventDefault();
        setViewMode((m) => (m === 'grid' ? 'list' : 'grid'));
        return;
      }
      if (k === 'r' && resumeCandidate) {
        e.preventDefault();
        resumeProject(resumeCandidate.project, resumeCandidate.pageIndex);
        return;
      }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !target?.closest('[data-project-card="true"]')) {
        const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-project-card="true"]'));
        if (cards.length > 0 && target?.tagName !== 'BUTTON') {
          e.preventDefault();
          (e.key === 'ArrowDown' ? cards[0] : cards[cards.length - 1]).focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showNewModal,
    openMenuId,
    renamingId,
    showModels,
    searchQuery,
    preferences.uiTheme,
    resumeCandidate,
    toggleFullscreen,
    updatePreferences,
    resumeProject,
  ]);

  return (
    <div className={`min-h-screen flex flex-col bs-home-canvas ${showAiCreator ? 'bs-momo-theme' : ''}`}>
      {showAiCreator && (
        <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
          <img
            src={MOMO_BACKDROP_SRC}
            alt=""
            referrerPolicy="no-referrer"
            data-testid="momo-backdrop-image"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className="w-full h-full object-cover object-center scale-[1.02]"
          />
          <div className="absolute inset-0 bs-momo-scrim" />
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        aria-label="Importer un fichier"
        accept=".docx,.pdf,.txt,.text,.md,.markdown,.rtf,.csv,.tsv,.html,.htm,.json"
        onChange={handleImportFile}
        className="sr-only"
      />

      {/* En-tête accueil sobre & professionnel */}
      <header className="sticky top-0 z-30 h-16 bs-home-header">
        <div className="max-w-[1360px] h-full mx-auto px-3.5 sm:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-[11px] bs-home-primary bs-home-tile flex items-center justify-center font-bold text-sm sm:text-base">
              B
            </span>
            <div className="leading-tight">
              <div className="font-bold text-sm sm:text-base tracking-tight whitespace-nowrap">BookStudio</div>
              <div className="text-[11px] text-[var(--bs-muted)] whitespace-nowrap hidden sm:block">
                Studio d’édition &amp; PAO professionnel
              </div>
            </div>
          </div>

          {!isFullscreen && (
            <div className="hidden md:flex flex-1 max-w-md relative">
              <Search className="w-4 h-4 text-[var(--bs-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un livre, un auteur ou une catégorie…"
                className="w-full h-9 pl-9 pr-4 rounded-[12px] bs-home-inset text-xs sm:text-sm outline-none transition"
              />
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
              className={`group relative w-8 h-8 sm:w-9 sm:h-9 rounded-[11px] flex items-center justify-center shrink-0 ${
                isFullscreen ? 'bs-home-primary' : 'bs-home-btn text-[var(--bs-text)]'
              }`}
            >
              {isFullscreen ? (
                <Minimize className="w-4 h-4 transition-transform duration-150 group-hover:scale-110" />
              ) : (
                <Maximize className="w-4 h-4 transition-transform duration-150 group-hover:scale-110" />
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-full left-1/2 -translate-x-1/2 mt-2.5 z-50 px-2.5 py-1 rounded-[9px] text-[11px] font-semibold tracking-tight whitespace-nowrap bg-slate-900/95 text-white dark:bg-white dark:text-slate-900 backdrop-blur-md shadow-[0_10px_24px_-6px_rgba(15,23,42,0.38)] ring-1 ring-white/15 dark:ring-slate-900/10 opacity-0 -translate-y-1 scale-95 transition-all duration-150 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:scale-100"
              >
                {isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
                <span
                  aria-hidden="true"
                  className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-slate-900/95 dark:bg-white"
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => updatePreferences({ uiTheme: preferences.uiTheme === 'dark' ? 'light' : 'dark' })}
              aria-label={preferences.uiTheme === 'dark' ? 'Mode clair' : 'Mode sombre'}
              className="group relative w-8 h-8 sm:w-9 sm:h-9 rounded-[11px] bs-home-btn text-[var(--bs-text)] flex items-center justify-center shrink-0"
            >
              {preferences.uiTheme === 'dark' ? (
                <Sun className="w-4 h-4 transition-transform duration-150 group-hover:scale-110" />
              ) : (
                <Moon className="w-4 h-4 transition-transform duration-150 group-hover:scale-110" />
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-full left-1/2 -translate-x-1/2 mt-2.5 z-50 px-2.5 py-1 rounded-[9px] text-[11px] font-semibold tracking-tight whitespace-nowrap bg-slate-900/95 text-white dark:bg-white dark:text-slate-900 backdrop-blur-md shadow-[0_10px_24px_-6px_rgba(15,23,42,0.38)] ring-1 ring-white/15 dark:ring-slate-900/10 opacity-0 -translate-y-1 scale-95 transition-all duration-150 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:scale-100"
              >
                {preferences.uiTheme === 'dark' ? 'Mode clair' : 'Mode sombre'}
                <span
                  aria-hidden="true"
                  className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-slate-900/95 dark:bg-white"
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInitialCategory('all');
                setShowNewModal(true);
              }}
              className="h-8 sm:h-9 px-3 sm:px-4 rounded-[11px] bs-home-primary text-[11.5px] sm:text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              Nouveau projet
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-[1360px] w-full mx-auto px-3.5 sm:px-8 py-6 sm:py-7 space-y-8">
        {showAiCreator ? (
          <AiBookCreatorSection onBack={() => setShowAiCreator(false)} />
        ) : (
          <>
        {/* Recherche mobile */}
        {!isFullscreen && (
          <div className="md:hidden relative">
            <Search className="w-4 h-4 text-[var(--bs-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un livre, un auteur ou une catégorie…"
              className="w-full h-10 pl-9 pr-4 rounded-[12px] bs-home-inset text-sm outline-none"
            />
          </div>
        )}

        {/* Carte de reprise (Travail non achevé) */}
        {resumeCandidate && (
          <section className="max-w-5xl mx-auto">
            <div className="rounded-[22px] p-5 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5 bs-home-card">
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                <div
                  style={{
                    backgroundColor: resumeCandidate.project.cover.bgColor || '#2563EB',
                    color: resumeCandidate.project.cover.textColor || '#FFFFFF',
                  }}
                  className="w-12 h-16 rounded-r-[8px] rounded-l-[3px] bs-home-tile p-1.5 flex flex-col justify-between shrink-0 relative overflow-hidden"
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1 bg-gradient-to-r from-black/30 to-transparent"
                  />
                  <div
                    style={{ backgroundColor: resumeCandidate.project.cover.accentColor || '#F59E0B' }}
                    className="h-0.5 w-full opacity-90"
                  />
                  <div className="text-[6.5px] font-bold leading-tight line-clamp-3 pl-0.5">
                    {resumeCandidate.project.title}
                  </div>
                  <div className="text-[5.5px] opacity-85 truncate pl-0.5">{resumeCandidate.project.author}</div>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--bs-muted)]">
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {resumeCandidate.isRecoveredUnsaved ? 'Brouillon récupéré' : 'Travail non achevé'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Sauvegardé {formatRelativeSaveTime(resumeCandidate.lastSavedAt)}</span>
                  </div>

                  <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                    {resumeCandidate.project.title}
                  </h1>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--bs-muted)] font-editorial-mono">
                    <span>
                      Page {resumeCandidate.pageIndex + 1} / {layoutStats[resumeCandidate.project.id]?.pages ?? 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{layoutStats[resumeCandidate.project.id]?.words ?? 0} mots</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">
                      {PROJECT_CATEGORIES.find((c) => c.id === resumeCandidate.project.category)?.label ??
                        resumeCandidate.project.category}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => resumeProject(resumeCandidate.project, resumeCandidate.pageIndex)}
                  className="h-9 px-4 rounded-[11px] bs-home-primary text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Reprendre (Page {resumeCandidate.pageIndex + 1})
                </button>
                <button
                  type="button"
                  onClick={dismissResumeBanner}
                  title="Masquer la reprise du travail en cours"
                  aria-label="Masquer la reprise du travail en cours"
                  className="h-9 w-9 rounded-[11px] bs-home-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Démarrer une création */}
        <section className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">Démarrer une création</h2>
              <p className="text-xs text-[var(--bs-muted)] mt-0.5">
                Types de livres pris en charge dans votre studio éditorial.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowModels((v) => !v)}
                aria-expanded={showModels}
                aria-label="Modèles"
                className={`group relative w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${
                  showModels ? 'bs-home-primary' : 'bs-home-btn text-blue-600 dark:text-blue-400'
                }`}
              >
                <Layers className="w-[18px] h-[18px] transition-transform duration-150 group-hover:scale-110" />
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 z-50 px-2.5 py-1 rounded-[9px] text-[11px] font-semibold tracking-tight whitespace-nowrap bg-slate-900/95 text-white dark:bg-white dark:text-slate-900 backdrop-blur-md shadow-[0_10px_24px_-6px_rgba(15,23,42,0.38)] ring-1 ring-white/15 dark:ring-slate-900/10 opacity-0 translate-y-1 scale-95 transition-all duration-150 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:scale-100"
                >
                  Modèles
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-slate-900/95 dark:bg-white"
                  />
                </span>
              </button>
              <button
                type="button"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                aria-label={isImporting ? 'Importation…' : 'Importer fichier'}
                className="group relative w-10 h-10 rounded-[12px] bs-home-btn text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 disabled:opacity-60"
              >
                <Upload className="w-[18px] h-[18px] transition-transform duration-150 group-hover:scale-110" />
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 z-50 px-2.5 py-1 rounded-[9px] text-[11px] font-semibold tracking-tight whitespace-nowrap bg-slate-900/95 text-white dark:bg-white dark:text-slate-900 backdrop-blur-md shadow-[0_10px_24px_-6px_rgba(15,23,42,0.38)] ring-1 ring-white/15 dark:ring-slate-900/10 opacity-0 translate-y-1 scale-95 transition-all duration-150 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:scale-100"
                >
                  {isImporting ? 'Importation…' : 'Importer fichier'}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-slate-900/95 dark:bg-white"
                  />
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowModels(false);
                  setShowAiCreator(true);
                }}
                aria-label="Créer un livre avec l’IA"
                className="h-10 px-4 rounded-full bs-momo-launch-btn text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>Momo</span>
              </button>
            </div>
          </div>
        </section>

        {/* Modèles de manuel scolaire (10 modèles pleine page — affichés uniquement sur clic du bouton Modèles) */}
        {showModels && (
          <section className="max-w-5xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">Modèles de manuel scolaire</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setInitialCategory('all');
                    setShowNewModal(true);
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Explorer les 12 catégories <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowModels(false)}
                  aria-label="Masquer les modèles"
                  title="Masquer les modèles"
                  className="p-1.5 rounded-[6px] bs-home-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {PROJECT_TEMPLATES.filter((tpl) => tpl.id !== 'blank').map((tpl) => {
              const spec = TEXTBOOK_MODEL_SPECS.find((m) => m.id === tpl.id);
              const pal = spec?.palette ?? {
                accent: '#96B58F',
                soft: '#E9F0E3',
                highlight: '#D8E5CF',
                border: '#A7C19F',
              };
              const isSpread = spec?.pageCount === 2;
              const pageBg = spec?.pageBgColor ?? '#FFFFFF';
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => void handleQuickTemplate(tpl.id)}
                  className="group text-left rounded-[20px] bs-home-card bs-home-card-hover p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    {/* Aperçu structurel miniature sans texte ni image */}
                    <div className="h-20 rounded-[13px] bs-home-inset p-2 flex items-center justify-center gap-1 overflow-hidden">
                      <div
                        style={{ backgroundColor: pageBg, borderColor: pal.border }}
                        className={`${isSpread ? 'w-11' : 'w-12'} h-16 rounded border p-1 flex flex-col gap-1 shrink-0`}
                      >
                        <div style={{ backgroundColor: pal.accent }} className="h-1.5 w-3/4 rounded-full" />
                        {spec?.number === 4 ? (
                          <div className="grid grid-cols-2 gap-0.5 flex-1">
                            <div style={{ backgroundColor: pal.soft }} className="rounded-sm" />
                            <div style={{ borderColor: pal.border }} className="rounded-sm border" />
                          </div>
                        ) : spec?.number === 5 || spec?.number === 8 ? (
                          <div className="flex flex-col gap-0.5 flex-1 justify-end">
                            <div style={{ backgroundColor: pal.soft }} className="h-1.5 rounded-sm" />
                            <div style={{ backgroundColor: pal.soft }} className="h-1.5 rounded-sm" />
                            <div style={{ backgroundColor: pal.soft }} className="h-1.5 rounded-sm" />
                          </div>
                        ) : spec?.number === 2 ? (
                          <>
                            <div style={{ backgroundColor: pal.soft, borderColor: pal.border }} className="h-2.5 rounded-sm border" />
                            <div style={{ backgroundColor: pal.highlight }} className="h-2 rounded-sm" />
                            <div style={{ backgroundColor: pal.accent }} className="h-1.5 w-full rounded-sm mt-auto" />
                          </>
                        ) : (
                          <div className="grid grid-cols-3 gap-0.5 flex-1">
                            <div style={{ backgroundColor: pal.soft }} className="rounded-sm col-span-1" />
                            <div style={{ backgroundColor: pal.highlight }} className="rounded-sm col-span-2 opacity-60" />
                          </div>
                        )}
                      </div>

                      {isSpread && (
                        <div
                          style={{ backgroundColor: pageBg, borderColor: pal.border }}
                          className="w-11 h-16 rounded border p-1 flex flex-col gap-1 shrink-0"
                        >
                          <div style={{ backgroundColor: pal.accent }} className="h-1.5 w-2/3 rounded-full" />
                          {spec?.number === 7 ? (
                            <div className="grid grid-cols-3 gap-0.5 py-0.5">
                              <div style={{ backgroundColor: pal.soft, borderColor: pal.border }} className="w-2 h-2 rounded-full border mx-auto" />
                              <div style={{ backgroundColor: pal.soft, borderColor: pal.border }} className="w-2 h-2 rounded-full border mx-auto" />
                              <div style={{ backgroundColor: pal.soft, borderColor: pal.border }} className="w-2 h-2 rounded-full border mx-auto" />
                            </div>
                          ) : spec?.number === 9 || spec?.number === 10 ? (
                            <div style={{ borderColor: pal.border }} className="flex-1 rounded-sm border grid grid-cols-3 grid-rows-3 gap-px p-px">
                              {Array.from({ length: 9 }).map((_, idx) => (
                                <div key={idx} style={{ backgroundColor: idx < 3 ? pal.accent : pal.soft }} />
                              ))}
                            </div>
                          ) : (
                            <div
                              style={{ borderColor: pal.border }}
                              className="flex-1 rounded-sm border border-dashed"
                            />
                          )}
                          <div style={{ backgroundColor: pal.highlight }} className="h-2 rounded-sm" />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                        {tpl.badge}
                      </span>
                      <span className="text-[10px] font-editorial-mono text-[var(--bs-muted)]">
                        {isSpread ? '2 p.' : '1 p.'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-[var(--bs-muted)] line-clamp-2 leading-relaxed">{tpl.description}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/50 text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1">
                    Utiliser <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
        )}

        {/* Mes Projets & Stockage */}
        <section className="max-w-5xl mx-auto space-y-4 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-[13px] bs-home-inset">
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
                  type="button"
                  onClick={() => setFilterTab(id)}
                  className={`px-3 py-1.5 rounded-[9px] text-xs whitespace-nowrap shrink-0 transition ${
                    filterTab === id
                      ? 'bs-home-card font-semibold text-[var(--bs-text)]'
                      : 'font-medium text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden lg:flex items-center gap-2.5 h-9 px-3.5 rounded-[11px] bs-home-card text-[11px] font-editorial-mono text-[var(--bs-muted)]">
                <span>{projects.length} liv.</span>
                <span aria-hidden="true">·</span>
                <span>{totalPages} p.</span>
                <span aria-hidden="true">·</span>
                <span>{formatBytes(storageInfo.usedBytes)}</span>
                <span className="w-10 h-1.5 rounded-full bs-home-inset overflow-hidden inline-block">
                  <span className="block h-full bg-blue-600 rounded-full" style={{ width: `${storagePct}%` }} />
                </span>
              </div>

              <select
                aria-label="Trier les projets"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'date' | 'name' | 'type')}
                className="h-9 px-3 rounded-[11px] bs-home-btn text-xs font-semibold outline-none cursor-pointer"
              >
                <option value="date">Trier : Dernière modification</option>
                <option value="name">Trier : Titre (A-Z)</option>
                <option value="type">Trier : Catégorie</option>
              </select>

              <div className="flex items-center h-9 rounded-[11px] bs-home-inset p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  title="Vue grille"
                  aria-label="Vue grille"
                  className={`h-7 w-7 rounded-[8px] flex items-center justify-center transition ${
                    viewMode === 'grid'
                      ? 'bs-home-btn text-blue-600 dark:text-blue-400'
                      : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  title="Vue liste"
                  aria-label="Vue liste"
                  className={`h-7 w-7 rounded-[8px] flex items-center justify-center transition ${
                    viewMode === 'list'
                      ? 'bs-home-btn text-blue-600 dark:text-blue-400'
                      : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="rounded-[22px] bs-home-card p-12 text-center space-y-3.5">
              <FileText className="w-8 h-8 text-[var(--bs-muted)] mx-auto opacity-60" />
              <div>
                <p className="text-sm font-bold">Aucun ouvrage dans cette vue</p>
                <p className="text-xs text-[var(--bs-muted)] mt-1">
                  Créez un nouveau livre, sélectionnez un modèle ou importez un fichier Word/PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInitialCategory('all');
                  setShowNewModal(true);
                }}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[11px] bs-home-primary text-xs font-semibold"
              >
                <Plus className="w-4 h-4" /> Nouveau projet
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProjects.map((p) => {
                const statusInfo = STATUS_META[p.status];
                const catName = PROJECT_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
                const pages = pageCounts[p.id] ?? 1;
                const sec0 = p.sections[0];
                const formatShort = sec0 ? PAGE_FORMATS[sec0.format]?.shortLabel ?? sec0.format : 'A4';

                return (
                  <article
                    key={p.id}
                    tabIndex={0}
                    data-project-card="true"
                    onKeyDown={(e) => handleProjectCardKeyDown(e, p)}
                    className="group relative rounded-[22px] bs-home-card bs-home-card-hover overflow-hidden flex flex-col outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <div
                      onClick={() => openProject(p)}
                      className="cursor-pointer h-48 p-5 flex items-center justify-center bs-home-inset m-3 rounded-[14px] relative"
                    >
                      <div
                        style={{
                          backgroundColor: p.cover.bgColor || '#1E3A5F',
                          color: p.cover.textColor || '#FFFFFF',
                        }}
                        className="w-28 h-38 rounded-r-[7px] rounded-l-[3px] bs-home-tile p-2.5 flex flex-col justify-between relative overflow-hidden group-hover:scale-[1.02] transition-transform"
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/25 via-black/10 to-transparent"
                        />
                        <div
                          style={{ backgroundColor: p.cover.accentColor || '#F59E0B' }}
                          className="h-0.5 w-full opacity-90"
                        />
                        <div className="my-auto pl-1">
                          <div className="text-[10.5px] font-bold leading-snug line-clamp-3">{p.title}</div>
                          <div className="text-[8px] opacity-80 mt-1 truncate">{p.author}</div>
                        </div>
                        <div className="text-[6.5px] uppercase tracking-wider opacity-70 truncate pl-1">
                          {p.cover.publisher}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          void toggleProjectFavorite(p.id);
                        }}
                        title={p.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                        aria-label={p.isFavorite ? `Retirer ${p.title} des favoris` : `Ajouter ${p.title} aux favoris`}
                        className={`absolute top-2.5 right-2.5 p-1.5 rounded-[6px] bs-home-btn transition ${
                          p.isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                        }`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            p.isFavorite ? 'fill-amber-400 text-amber-500' : 'text-[var(--bs-muted)]'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="px-4 pb-4 pt-1 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={`font-semibold ${statusInfo.textCls}`}>
                            {statusInfo.label}
                            {p.isShared ? ' · Partagé' : ''}
                          </span>
                          <span className="font-editorial-mono text-[var(--bs-muted)]">
                            {formatShort} · {pages} p.
                          </span>
                        </div>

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
                            className="w-full px-2.5 py-1 text-sm font-bold rounded-[6px] bs-home-inset outline-none"
                          />
                        ) : (
                          <h3
                            onClick={() => openProject(p)}
                            className="text-sm font-bold truncate cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                          >
                            {p.title}
                          </h3>
                        )}

                        <div className="text-xs text-[var(--bs-muted)] truncate">
                          {catName}
                          {p.author ? ` · ${p.author}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-[var(--bs-border)] text-[11px] text-[var(--bs-muted)]">
                        <span className="font-editorial-mono">
                          {new Date(p.updatedAt).toLocaleDateString('fr-FR')}
                        </span>
                        <div className="relative flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openProject(p)}
                            className="h-8 px-3.5 rounded-[6px] bs-home-primary text-xs font-semibold"
                          >
                            Ouvrir
                          </button>
                          <button
                            type="button"
                            aria-label={`Plus d'actions pour ${p.title}`}
                            onClick={() => setOpenMenuId(openMenuId === p.id ? null : p.id)}
                            className="h-8 w-8 rounded-[6px] bs-home-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {openMenuId === p.id && (
                            <div
                              onMouseLeave={() => setOpenMenuId(null)}
                              className="absolute right-0 bottom-10 z-40 w-48 rounded-[8px] bs-home-card shadow-lg py-1.5 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openProject(p);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-blue-500/10 flex items-center gap-2"
                              >
                                <FolderOpen className="w-3.5 h-3.5" /> Ouvrir
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setRenamingId(p.id);
                                  setRenameValue(p.title);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-blue-500/10 flex items-center gap-2"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Renommer
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void duplicateProject(p);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-blue-500/10 flex items-center gap-2"
                              >
                                <Copy className="w-3.5 h-3.5" /> Dupliquer
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void toggleProjectShared(p.id);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-blue-500/10 flex items-center gap-2"
                              >
                                <Share2 className="w-3.5 h-3.5" /> {p.isShared ? 'Retirer du partage' : 'Partager'}
                              </button>
                              <div className="px-3 py-1.5 border-y border-slate-200/70 dark:border-slate-700/50 my-0.5 space-y-1">
                                <div className="text-[10px] font-semibold text-[var(--bs-muted)]">Statut</div>
                                <select
                                  aria-label={`Statut de ${p.title}`}
                                  value={p.status}
                                  onClick={(ev) => ev.stopPropagation()}
                                  onChange={(ev) => {
                                    setOpenMenuId(null);
                                    void updateProjectStatus(p.id, ev.target.value as ProjectStatus);
                                  }}
                                  className="w-full px-2 py-1 rounded-lg bs-home-inset text-[11px]"
                                >
                                  <option value="draft">Brouillon</option>
                                  <option value="review">En révision</option>
                                  <option value="ready">Prêt à imprimer</option>
                                  <option value="archived">Archivé</option>
                                </select>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void updateProjectStatus(p.id, p.status === 'archived' ? 'draft' : 'archived');
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-blue-500/10 flex items-center gap-2"
                              >
                                <Archive className="w-3.5 h-3.5" /> {p.status === 'archived' ? 'Restaurer' : 'Archiver'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void removeProject(p.id);
                                }}
                                className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-500/10 flex items-center gap-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Supprimer
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[22px] bs-home-card overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[var(--bs-border)] text-[var(--bs-muted)] bg-[var(--bs-surface-alt)]/45">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Ouvrage</th>
                    <th className="py-2.5 px-4 font-semibold">Catégorie</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Pages</th>
                    <th className="py-2.5 px-4 font-semibold">Statut</th>
                    <th className="py-2.5 px-4 font-semibold">Modifié</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.map((p) => {
                    const catName = PROJECT_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
                    return (
                      <tr
                        key={p.id}
                        tabIndex={0}
                        data-project-card="true"
                        onKeyDown={(e) => handleProjectCardKeyDown(e, p)}
                        className="border-b border-[var(--bs-border)] last:border-b-0 hover:bg-blue-500/5 transition-colors outline-none focus-visible:bg-blue-500/10"
                      >
                        <td className="py-3 px-4 font-semibold">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={p.isFavorite ? `Retirer ${p.title} des favoris` : `Ajouter ${p.title} aux favoris`}
                              onClick={() => void toggleProjectFavorite(p.id)}
                              className="p-1 rounded-[6px] bs-home-btn"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${p.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-[var(--bs-muted)]'}`}
                              />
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
                                className="px-2 py-0.5 text-xs font-semibold rounded-[6px] bs-home-inset outline-none"
                              />
                            ) : (
                              <button type="button" onClick={() => openProject(p)} className="hover:text-blue-600 text-left">
                                {p.title}
                              </button>
                            )}
                            {p.isShared && (
                              <span className="text-[11px] font-medium text-blue-600">· Partagé</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[var(--bs-muted)]">{catName}</td>
                        <td className="py-3 px-4 text-right font-editorial-mono">{pageCounts[p.id] ?? 1}</td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Statut de ${p.title}`}
                            value={p.status}
                            onChange={(e) => void updateProjectStatus(p.id, e.target.value as ProjectStatus)}
                            className="px-2 py-1 rounded-[6px] bs-home-inset text-[11px] font-medium"
                          >
                            <option value="draft">Brouillon</option>
                            <option value="review">En révision</option>
                            <option value="ready">Prêt à imprimer</option>
                            <option value="archived">Archivé</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-[var(--bs-muted)] font-editorial-mono">
                          {new Date(p.updatedAt).toLocaleDateString('fr-FR')}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openProject(p)}
                              title={`Ouvrir « ${p.title} »`}
                              aria-label={`Ouvrir ${p.title}`}
                              className="w-7 h-7 rounded-[6px] bs-home-btn text-blue-600 dark:text-blue-400 inline-flex items-center justify-center"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(p.id);
                                setRenameValue(p.title);
                              }}
                              title={`Renommer « ${p.title} »`}
                              aria-label={`Renommer ${p.title}`}
                              className="w-7 h-7 rounded-[6px] bs-home-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] inline-flex items-center justify-center"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleProjectShared(p.id)}
                              title={p.isShared ? `Retirer « ${p.title} » du partage` : `Partager « ${p.title} »`}
                              aria-label={p.isShared ? `Retirer ${p.title} du partage` : `Partager ${p.title}`}
                              className={`w-7 h-7 rounded-[6px] bs-home-btn inline-flex items-center justify-center ${
                                p.isShared ? 'text-blue-600 dark:text-blue-400' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                              }`}
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void duplicateProject(p)}
                              title={`Dupliquer « ${p.title} »`}
                              aria-label={`Dupliquer ${p.title}`}
                              className="w-7 h-7 rounded-[6px] bs-home-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] inline-flex items-center justify-center"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void updateProjectStatus(p.id, p.status === 'archived' ? 'draft' : 'archived')}
                              title={p.status === 'archived' ? `Restaurer « ${p.title} »` : `Archiver « ${p.title} »`}
                              aria-label={p.status === 'archived' ? `Restaurer ${p.title}` : `Archiver ${p.title}`}
                              className="w-7 h-7 rounded-[6px] bs-home-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] inline-flex items-center justify-center"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeProject(p.id)}
                              title={`Supprimer « ${p.title} »`}
                              aria-label={`Supprimer ${p.title}`}
                              className="w-7 h-7 rounded-[6px] bs-home-btn text-rose-600 hover:bg-rose-500/10 inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
          </>
        )}
      </main>

      {/* Bande défilante collée tout en bas de l'accueil sans aucun encadrement */}
      {!showAiCreator && (
      <div
        aria-label="Liste défilante horizontale des types de livres"
        className="sticky bottom-0 z-20 w-full py-2.5 overflow-hidden bs-marquee-mask pointer-events-none select-none"
      >
        <div className="bs-marquee-track-left">
          {[0, 1].map((pass) => (
            <div
              key={pass}
              aria-hidden={pass === 1 ? true : undefined}
              className="flex items-center gap-5 pr-5 shrink-0"
            >
              {shuffledBookTypes.map((entry) => {
                const Icon = BOOK_TYPE_ICON_MAP[entry.iconKey] ?? BookOpen;
                return (
                  <div
                    key={`${pass}-${entry.id}`}
                    data-book-type-item={pass === 0 ? 'true' : undefined}
                    className="flex items-center gap-2.5 shrink-0"
                  >
                    <span
                      className={`w-8 h-8 rounded-[10px] bg-gradient-to-br ${entry.tileGrad} text-white bs-home-tile flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-semibold whitespace-nowrap">
                      {formatBookTypeTickerLabel(entry.label)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      )}

      {showNewModal && (
        <NewProjectModal
          initialCategory={initialCategory}
          onClose={() => setShowNewModal(false)}
          onImportClick={() => {
            fileInputRef.current?.click();
            setShowNewModal(false);
          }}
        />
      )}
    </div>
  );
};
