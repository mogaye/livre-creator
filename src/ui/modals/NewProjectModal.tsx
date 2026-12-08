import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookPlus,
  Check,
  FilePlus2,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  BOOK_TYPES_CATALOG,
  type BookTypeCatalogEntry,
} from '../../core/editorial/bookTypesCatalog';
import { PAGE_FORMAT_GROUPS, PAGE_FORMATS } from '../../core/layout/units';
import { createPureBlankDocument } from '../../core/model/defaults';
import type { PageFormatKey, PageOrientation, ProjectCategory } from '../../core/model/types';
import { PROJECT_CATEGORIES } from '../../core/templates/templates';
import { THEMES } from '../../core/themes/themes';
import { useBookStudio } from '../../state/useBookStudio';
import { BookTypeIcon } from '../components/BookTypeIcon';

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const NewProjectModal: React.FC<{
  initialCategory?: ProjectCategory | 'all';
  onClose: () => void;
  onImportClick: () => void;
}> = ({ initialCategory = 'all', onClose, onImportClick }) => {
  const { createNewProject } = useBookStudio();

  // Étape : recherche parmi les types OU saisie du nom de fichier et infos
  const [step, setStep] = useState<'search' | 'details'>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Mode sélectionné (un des types, un sujet libre saisi, ou Document vierge)
  const [selectedBookType, setSelectedBookType] = useState<BookTypeCatalogEntry | null>(null);
  const [isBlankMode, setIsBlankMode] = useState(false);

  // Nom du fichier et informations du projet
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [author, setAuthor] = useState('');
  const [publisher, setPublisher] = useState('');
  const [language, setLanguage] = useState('fr');
  const [category, setCategory] = useState<ProjectCategory>(
    initialCategory === 'all' ? 'documents-personnalises' : initialCategory
  );
  const [themeId, setThemeId] = useState('academique');
  const [pageFormat, setPageFormat] = useState<PageFormatKey>('A4');
  const [pageOrientation, setPageOrientation] = useState<PageOrientation>('portrait');
  const [customWidthMm, setCustomWidthMm] = useState(210);
  const [customHeightMm, setCustomHeightMm] = useState(297);

  const normalizedQuery = normalizeSearch(searchQuery);

  const filteredBookTypes = useMemo(() => {
    const baseList =
      initialCategory !== 'all' && !normalizedQuery
        ? [
            ...BOOK_TYPES_CATALOG.filter((b) => b.category === initialCategory),
            ...BOOK_TYPES_CATALOG.filter((b) => b.category !== initialCategory),
          ]
        : BOOK_TYPES_CATALOG;

    if (!normalizedQuery) return baseList;

    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return baseList.filter((entry) => {
      const catLabel = PROJECT_CATEGORIES.find((c) => c.id === entry.category)?.label ?? '';
      const haystack = normalizeSearch(`${entry.label} ${entry.family} ${catLabel}`);
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [initialCategory, normalizedQuery]);

  const handleFormatChange = (nextFmt: PageFormatKey) => {
    setPageFormat(nextFmt);
    if (nextFmt !== 'CUSTOM') {
      const spec = PAGE_FORMATS[nextFmt];
      if (spec) {
        setCustomWidthMm(spec.widthMm);
        setCustomHeightMm(spec.heightMm);
      }
    }
  };

  const selectBookType = (entry: BookTypeCatalogEntry) => {
    setSelectedBookType(entry);
    setIsBlankMode(false);
    setCategory(entry.category);
    setThemeId(entry.themeId);
    handleFormatChange(entry.format);
    setPageOrientation(entry.category === 'presentations-visuelles' ? 'landscape' : 'portrait');
    setTitle('');
    setSubtitle('');
    setStep('details');
  };

  const selectCustomFromQuery = () => {
    const customLabel = searchQuery.trim();
    const cat: ProjectCategory = initialCategory === 'all' ? 'documents-personnalises' : initialCategory;
    setSelectedBookType(null);
    setIsBlankMode(false);
    setCategory(cat);
    setThemeId('academique');
    handleFormatChange('A4');
    setPageOrientation('portrait');
    setTitle(customLabel);
    setSubtitle('');
    setStep('details');
  };

  const selectBlankDocument = () => {
    const cat: ProjectCategory = initialCategory === 'all' ? 'documents-personnalises' : initialCategory;
    setSelectedBookType(null);
    setIsBlankMode(true);
    setCategory(cat);
    setThemeId('minimaliste');
    handleFormatChange('A4');
    setPageOrientation('portrait');
    setTitle('');
    setSubtitle('');
    setStep('details');
  };

  const submitProject = async () => {
    const fallbackTitle = isBlankMode
      ? 'Document vierge'
      : selectedBookType?.label || 'Nouvel ouvrage';
    const finalTitle = title.trim() || fallbackTitle;
    const finalAuthor = author.trim();
    const finalSubtitle = subtitle.trim();
    const finalPublisher = publisher.trim() || 'Éditions BookStudio';

    const doc = createPureBlankDocument(finalTitle, category, themeId, finalAuthor, {
      format: pageFormat,
      orientation: pageOrientation,
      customWidthMm,
      customHeightMm,
    });
    doc.subtitle = finalSubtitle;
    doc.publisher = finalPublisher;
    doc.language = language;
    doc.cover.subtitle = finalSubtitle;
    doc.cover.publisher = finalPublisher;
    await createNewProject(doc);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitProject();
  };

  useEffect(() => {
    setActiveIndex(searchQuery.trim() && filteredBookTypes.length > 0 ? 0 : -1);
  }, [searchQuery, filteredBookTypes.length]);

  useEffect(() => {
    if (activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [activeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (step === 'details') {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          void submitProject();
          return;
        }
        if (e.altKey && e.key === 'ArrowLeft') {
          e.preventDefault();
          setStep('search');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const moveGridHighlight = (delta: number) => {
    const len = filteredBookTypes.length;
    if (len === 0) return -1;
    let next: number;
    if (activeIndex < 0) {
      next = delta >= 0 ? 0 : len - 1;
    } else {
      next = Math.max(0, Math.min(len - 1, activeIndex + delta));
    }
    setActiveIndex(next);
    return next;
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const colStep = typeof window !== 'undefined' && window.innerWidth >= 1024 ? 3 : typeof window !== 'undefined' && window.innerWidth >= 640 ? 2 : 1;
    if (e.key === 'ArrowDown') {
      if (filteredBookTypes.length === 0) return;
      e.preventDefault();
      moveGridHighlight(activeIndex < 0 ? 1 : colStep);
      return;
    }
    if (e.key === 'ArrowUp') {
      if (filteredBookTypes.length === 0) return;
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < colStep) {
        setActiveIndex(-1);
      } else {
        moveGridHighlight(-colStep);
      }
      return;
    }
    if (e.key === 'ArrowRight' && activeIndex >= 0) {
      e.preventDefault();
      moveGridHighlight(1);
      return;
    }
    if (e.key === 'ArrowLeft' && activeIndex >= 0) {
      e.preventDefault();
      moveGridHighlight(-1);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && filteredBookTypes[activeIndex]) {
        selectBookType(filteredBookTypes[activeIndex]);
      } else if (filteredBookTypes.length > 0 && searchQuery.trim().length > 0) {
        selectBookType(filteredBookTypes[0]);
      } else if (searchQuery.trim().length > 0) {
        selectCustomFromQuery();
      } else if (filteredBookTypes.length > 0) {
        selectBookType(filteredBookTypes[0]);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bs-win-backdrop flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-[9px] bs-win-shell flex flex-col overflow-hidden">
        {/* En-tête épuré */}
        <div className="px-5 py-3.5 bs-win-header flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[7px] bs-win-primary flex items-center justify-center shrink-0">
              <BookPlus className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight truncate">Nouveau projet</h2>
              <p className="text-[11px] text-[var(--bs-muted)] truncate">
                {step === 'search'
                  ? 'Recherchez ce que vous souhaitez écrire ou choisissez un type d’ouvrage'
                  : 'Renseignez le nom du fichier et les informations du projet'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={selectBlankDocument}
              className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                step === 'details' && isBlankMode ? 'bs-win-primary' : 'bs-win-btn'
              }`}
            >
              <FilePlus2 className="w-3.5 h-3.5" /> Document vierge
            </button>

            <button
              type="button"
              onClick={onImportClick}
              className="px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 bs-win-btn whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600" /> Importer fichier
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="p-2 rounded-[6px] bs-win-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ÉTAPE 1 : Barre de recherche "Vous voulez écrire quoi ?" + 500 types */}
        {step === 'search' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="px-6 pt-5 pb-4 border-b border-[var(--bs-border)] space-y-3 shrink-0">
              <label htmlFor="book-type-search-input" className="block text-sm font-bold tracking-tight">
                Vous voulez écrire quoi ?
              </label>
              <div className="relative">
                <Search className="w-4.5 h-4.5 text-[var(--bs-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="book-type-search-input"
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  aria-label="Vous voulez écrire quoi ?"
                  placeholder="Vous voulez écrire quoi ? (ex : roman policier, manuel de maths, cahier d’exercices, guide…)"
                  className="w-full pl-10 pr-10 py-2.5 rounded-[7px] bs-win-inset text-sm outline-none focus:ring-2 focus:ring-blue-500/35 transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-[5px] text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bs-no-scrollbar px-6 py-4 space-y-4">
              {filteredBookTypes.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {filteredBookTypes.map((entry, idx) => {
                    const isHighlighted = idx === activeIndex;
                    return (
                      <button
                        key={entry.id}
                        ref={(el) => {
                          optionRefs.current[idx] = el;
                        }}
                        type="button"
                        data-book-type-option="true"
                        aria-selected={isHighlighted}
                        onClick={() => selectBookType(entry)}
                        onKeyDown={(e) => {
                          const colStep = typeof window !== 'undefined' && window.innerWidth >= 1024 ? 3 : typeof window !== 'undefined' && window.innerWidth >= 640 ? 2 : 1;
                          if (e.key === 'ArrowRight') {
                            e.preventDefault();
                            const n = Math.min(filteredBookTypes.length - 1, idx + 1);
                            setActiveIndex(n);
                            optionRefs.current[n]?.focus();
                          } else if (e.key === 'ArrowLeft') {
                            e.preventDefault();
                            const n = Math.max(0, idx - 1);
                            setActiveIndex(n);
                            optionRefs.current[n]?.focus();
                          } else if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            const n = Math.min(filteredBookTypes.length - 1, idx + colStep);
                            setActiveIndex(n);
                            optionRefs.current[n]?.focus();
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            const n = Math.max(0, idx - colStep);
                            setActiveIndex(n);
                            optionRefs.current[n]?.focus();
                          }
                        }}
                        className={`text-left px-3.5 py-2.5 rounded-[7px] bs-win-tile flex items-center gap-3 transition hover:ring-2 hover:ring-blue-500/35 outline-none ${
                          isHighlighted ? 'ring-2 ring-blue-500 bg-blue-500/10' : ''
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-[6px] bg-gradient-to-br ${entry.tileGrad} text-white flex items-center justify-center shrink-0`}
                        >
                          <BookTypeIcon iconKey={entry.iconKey} className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-semibold leading-snug line-clamp-2">
                          {entry.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[8px] bs-win-card p-6 text-center space-y-3">
                  <p className="text-xs text-[var(--bs-muted)]">
                    Aucun type exact trouvé pour « <span className="font-semibold text-[var(--bs-text)]">{searchQuery.trim()}</span> ».
                  </p>
                </div>
              )}

              {searchQuery.trim().length > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={selectCustomFromQuery}
                    className="w-full px-4 py-3 rounded-[7px] bs-win-btn flex items-center justify-between gap-3 text-xs font-semibold hover:ring-2 hover:ring-blue-500/30 transition"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="truncate">
                        Créer directement : « {searchQuery.trim()} »
                      </span>
                    </span>
                    <span className="text-blue-600 dark:text-blue-400 shrink-0">Continuer →</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ÉTAPE 2 : Quand on sélectionne un mode -> nom du fichier + infos */}
        {step === 'details' && (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="px-6 py-3 border-b border-[var(--bs-border)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setStep('search')}
                className="px-3 py-1.5 rounded-[6px] bs-win-btn text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Changer de type
              </button>

              <div className="flex items-center gap-2 text-xs font-semibold">
                {selectedBookType ? (
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[6px] bs-win-inset">
                    <span
                      className={`w-5 h-5 rounded-[5px] bg-gradient-to-br ${selectedBookType.tileGrad} text-white flex items-center justify-center`}
                    >
                      <BookTypeIcon iconKey={selectedBookType.iconKey} className="w-3 h-3" />
                    </span>
                    <span>{selectedBookType.label}</span>
                  </span>
                ) : isBlankMode ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bs-win-inset">
                    <FilePlus2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Document vierge</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bs-win-inset">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Ouvrage personnalisé</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bs-no-scrollbar p-6 space-y-5 text-xs">
              {/* Nom du fichier & infos principales */}
              <div className="bs-win-card rounded-[8px] p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block sm:col-span-2">
                    <span className="font-semibold block mb-1.5">
                      Nom du fichier / Titre du livre
                    </span>
                    <input
                      autoFocus
                      type="text"
                      aria-label="Nom du fichier / Titre du livre"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={
                        isBlankMode
                          ? 'Ex : Mon document vierge'
                          : `Ex : ${selectedBookType?.label ?? 'Mon nouvel ouvrage'}`
                      }
                      className="w-full px-3.5 py-2.5 rounded-[6px] bs-win-inset text-sm outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold block mb-1">Auteur</span>
                    <input
                      type="text"
                      aria-label="Auteur"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Prénom Nom"
                      className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold block mb-1">Sous-titre</span>
                    <input
                      type="text"
                      aria-label="Sous-titre"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Sous-titre ou description (optionnel)"
                      className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold block mb-1">Éditeur / Collection</span>
                    <input
                      type="text"
                      aria-label="Éditeur"
                      value={publisher}
                      onChange={(e) => setPublisher(e.target.value)}
                      placeholder="Éditions BookStudio (optionnel)"
                      className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold block mb-1">Langue</span>
                    <select
                      aria-label="Langue"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none cursor-pointer"
                    >
                      <option value="fr">Français</option>
                      <option value="en">Anglais</option>
                      <option value="es">Espagnol</option>
                      <option value="ar">Arabe</option>
                      <option value="de">Allemand</option>
                      <option value="it">Italien</option>
                      <option value="pt">Portugais</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Format, orientation & thème */}
              <div className="bs-win-card rounded-[8px] p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <label className="block">
                    <span className="font-semibold block mb-1">Format de page</span>
                    <select
                      aria-label="Format de page initial"
                      value={pageFormat}
                      onChange={(e) => handleFormatChange(e.target.value as PageFormatKey)}
                      className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none cursor-pointer"
                    >
                      {PAGE_FORMAT_GROUPS.map((grp) => (
                        <optgroup key={grp.label} label={grp.label}>
                          {grp.keys.map((k) => (
                            <option key={k} value={k}>
                              {PAGE_FORMATS[k].label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>

                  <div>
                    <span className="font-semibold block mb-1">Orientation</span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[7px] bs-win-inset">
                      <button
                        type="button"
                        onClick={() => setPageOrientation('portrait')}
                        className={`py-1.5 rounded-[5px] font-semibold transition ${
                          pageOrientation === 'portrait'
                            ? 'bs-win-primary'
                            : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                        }`}
                      >
                        Portrait
                      </button>
                      <button
                        type="button"
                        onClick={() => setPageOrientation('landscape')}
                        className={`py-1.5 rounded-[5px] font-semibold transition ${
                          pageOrientation === 'landscape'
                            ? 'bs-win-primary'
                            : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                        }`}
                      >
                        Paysage
                      </button>
                    </div>
                  </div>

                  <label className="block">
                    <span className="font-semibold block mb-1">Thème graphique</span>
                    <select
                      aria-label="Thème graphique"
                      value={themeId}
                      onChange={(e) => setThemeId(e.target.value)}
                      className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none cursor-pointer"
                    >
                      {THEMES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {pageFormat === 'CUSTOM' && (
                  <div className="grid grid-cols-2 gap-3.5">
                    <label className="block">
                      <span className="font-semibold block mb-1">Largeur sur mesure (mm)</span>
                      <input
                        type="number"
                        aria-label="Largeur sur mesure (mm)"
                        min={50}
                        max={800}
                        value={customWidthMm}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) setCustomWidthMm(Math.max(50, Math.min(800, v)));
                        }}
                        className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold block mb-1">Hauteur sur mesure (mm)</span>
                      <input
                        type="number"
                        aria-label="Hauteur sur mesure (mm)"
                        min={50}
                        max={800}
                        value={customHeightMm}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) setCustomHeightMm(Math.max(50, Math.min(800, v)));
                        }}
                        className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>

            </div>

            <div className="px-5 py-3.5 bs-win-header border-t border-[var(--bs-border)] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setStep('search')}
                className="px-4 py-2 rounded-[6px] bs-win-btn text-xs font-semibold"
              >
                Retour
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-[6px] bs-win-primary text-xs font-semibold inline-flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                {isBlankMode ? 'Créer le document vierge' : 'Créer le projet'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
