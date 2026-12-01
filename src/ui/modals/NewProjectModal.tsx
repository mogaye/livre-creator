import React, { useState } from 'react';
import { BookPlus, FilePlus2, Sparkles, Upload, Wand2, X } from 'lucide-react';
import type { PageFormatKey, PageOrientation, ProjectCategory } from '../../core/model/types';
import { createPureBlankDocument } from '../../core/model/defaults';
import { PAGE_FORMAT_GROUPS, PAGE_FORMATS } from '../../core/layout/units';
import {
  generateStructuredBook,
  PROJECT_CATEGORIES,
  PROJECT_TEMPLATES,
} from '../../core/templates/templates';
import { THEMES } from '../../core/themes/themes';
import { useBookStudio } from '../../state/useBookStudio';

export const NewProjectModal: React.FC<{
  initialCategory?: ProjectCategory | 'all';
  onClose: () => void;
  onImportClick: () => void;
}> = ({ initialCategory = 'all', onClose, onImportClick }) => {
  const { createNewProject } = useBookStudio();
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory | 'all'>(initialCategory);
  const [mode, setMode] = useState<'templates' | 'guided' | 'blank'>('templates');

  // Champs création guidée / IA
  const [title, setTitle] = useState('Mon Nouvel Ouvrage');
  const [subtitle, setSubtitle] = useState('Édition complète et illustrée');
  const [author, setAuthor] = useState('Prénom Nom');
  const [themeId, setThemeId] = useState('academique');
  const [chaptersRaw, setChaptersRaw] = useState(
    'Introduction et enjeux\nFondements théoriques\nMéthodes et applications\nSynthèse et exercices'
  );
  const [includeToc, setIncludeToc] = useState(true);
  const [includeExercises, setIncludeExercises] = useState(true);
  const [includeGlossary, setIncludeGlossary] = useState(true);
  const [pageFormat, setPageFormat] = useState<PageFormatKey>('A4');
  const [pageOrientation, setPageOrientation] = useState<PageOrientation>('portrait');
  const [customWidthMm, setCustomWidthMm] = useState(210);
  const [customHeightMm, setCustomHeightMm] = useState(297);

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

  const visibleTemplates =
    selectedCategory === 'all'
      ? PROJECT_TEMPLATES
      : PROJECT_TEMPLATES.filter((t) => t.category === selectedCategory);

  const handleCreateGuided = async () => {
    const cat: ProjectCategory = selectedCategory === 'all' ? 'livres-scolaires' : selectedCategory;
    const doc = generateStructuredBook({
      title: title.trim() || 'Nouvel Ouvrage',
      subtitle,
      author,
      category: cat,
      themeId,
      chapterTitles: chaptersRaw.split('\n').map((l) => l.trim()).filter(Boolean),
      includeToc,
      includeExercises,
      includeGlossary,
      format: pageFormat,
      orientation: pageOrientation,
      customWidthMm,
      customHeightMm,
    });
    await createNewProject(doc);
    onClose();
  };

  const handleCreateBlank = async () => {
    const cat: ProjectCategory = selectedCategory === 'all' ? 'documents-personnalises' : selectedCategory;
    const cleanTitle = title.trim() === 'Mon Nouvel Ouvrage' || !title.trim() ? 'Document vierge' : title.trim();
    const cleanAuthor = author.trim() === 'Prénom Nom' ? '' : author.trim();
    await createNewProject(
      createPureBlankDocument(cleanTitle, cat, themeId, cleanAuthor, {
        format: pageFormat,
        orientation: pageOrientation,
        customWidthMm,
        customHeightMm,
      })
    );
    onClose();
  };

  const renderFormatControls = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="block">
        <span className="font-semibold block mb-1">Format de page</span>
        <select
          aria-label="Format de page initial"
          value={pageFormat}
          onChange={(e) => handleFormatChange(e.target.value as PageFormatKey)}
          className="w-full px-3 py-2 rounded-xl bs-win-inset text-xs outline-none cursor-pointer"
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
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bs-win-inset">
          <button
            type="button"
            onClick={() => setPageOrientation('portrait')}
            className={`py-1.5 rounded-lg font-semibold transition ${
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
            className={`py-1.5 rounded-lg font-semibold transition ${
              pageOrientation === 'landscape'
                ? 'bs-win-primary'
                : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
            }`}
          >
            Paysage
          </button>
        </div>
      </div>

      {pageFormat === 'CUSTOM' && (
        <div className="sm:col-span-2 grid grid-cols-2 gap-3">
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
              className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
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
              className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
            />
          </label>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bs-win-backdrop flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] rounded-3xl bs-win-shell flex flex-col overflow-hidden">
        {/* En-tête fenêtre modèle Image 3 : Marque/Titre gauche — Liens de mode + CTA Importer + Fermer droite */}
        <div className="px-6 py-4 bs-win-header flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bs-win-primary flex items-center justify-center shrink-0">
              <BookPlus className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight truncate">Nouveau projet éditorial</h2>
              <p className="text-[11px] text-[var(--bs-muted)] truncate">
                Choisissez un type d’ouvrage et lancez votre création sur une grille structurée
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-xl bs-win-inset">
              <button
                type="button"
                onClick={() => setMode('templates')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                  mode === 'templates'
                    ? 'bs-win-primary'
                    : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> Modèles préconçus
              </button>
              <button
                type="button"
                onClick={() => setMode('guided')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                  mode === 'guided'
                    ? 'bs-win-primary'
                    : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" /> Structure générée / IA
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('blank');
                  if (title === 'Mon Nouvel Ouvrage') setTitle('Document vierge');
                  if (author === 'Prénom Nom') setAuthor('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                  mode === 'blank'
                    ? 'bs-win-primary'
                    : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Document vierge
              </button>
            </div>

            <button
              type="button"
              onClick={onImportClick}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 bs-win-btn whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600" /> Importer DOCX / PDF / TXT
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="p-2 rounded-xl bs-win-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          {/* Colonne gauche : Contexte + matrice des 12 catégories */}
          <aside className="md:col-span-4 border-r bs-win-sidebar p-4 overflow-y-auto space-y-2.5">
            <div className="px-1">
              <div className="text-xs font-bold">Types d’ouvrages</div>
              <p className="text-[11px] text-[var(--bs-muted)] mt-0.5">
                Chaque type adapte l’interface de rédaction et les modèles disponibles.
              </p>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  selectedCategory === 'all' ? 'bs-win-tile-active' : 'bs-win-btn'
                }`}
              >
                Toutes les catégories (12)
              </button>
              {PROJECT_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setThemeId(cat.defaultThemeId);
                    }}
                    className={`w-full text-left px-3.5 py-2 rounded-xl transition ${
                      active ? 'bs-win-tile-active' : 'bs-win-tile'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{cat.label}</div>
                    <div
                      className={`text-[10.5px] truncate mt-0.5 ${
                        active ? 'text-blue-100' : 'text-[var(--bs-muted)]'
                      }`}
                    >
                      {cat.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Zone principale droite : Grille modèle Image 3 + effets verre dépoli 3D */}
          <div className="md:col-span-8 p-6 overflow-y-auto flex flex-col gap-5">
            {mode === 'templates' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold">
                    Modèles recommandés ({(visibleTemplates.length > 0 ? visibleTemplates : PROJECT_TEMPLATES).length})
                  </span>
                  <span className="text-[11px] text-[var(--bs-muted)]">
                    Cliquez sur une tuile pour ouvrir le studio
                  </span>
                </div>
                <div className="bs-win-matrix grid grid-cols-1 sm:grid-cols-2 gap-px p-px">
                  {(visibleTemplates.length > 0 ? visibleTemplates : PROJECT_TEMPLATES).map((tpl, idx) => (
                    <button
                      type="button"
                      key={tpl.id}
                      onClick={async () => {
                        await createNewProject(tpl.build());
                        onClose();
                      }}
                      className={`text-left p-5 transition flex flex-col justify-between gap-3 ${
                        idx === 0 ? 'bs-win-tile-active' : 'bs-win-tile'
                      }`}
                    >
                      <div>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            idx === 0 ? 'text-blue-100' : 'text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {tpl.badge}
                        </span>
                        <h4 className="text-sm font-bold mt-1">{tpl.name}</h4>
                        <p
                          className={`text-xs mt-1.5 leading-relaxed ${
                            idx === 0 ? 'text-blue-50' : 'text-[var(--bs-muted)]'
                          }`}
                        >
                          {tpl.description}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          idx === 0 ? 'text-white' : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        Créer avec ce modèle →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === 'guided' && (
              <div className="bs-win-card rounded-2xl p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-semibold block mb-1">Titre du livre / manuel</span>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold block mb-1">Auteur</span>
                    <input
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-semibold block mb-1">Sous-titre</span>
                    <input
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold block mb-1">Thème graphique</span>
                    <select
                      value={themeId}
                      onChange={(e) => setThemeId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none cursor-pointer"
                    >
                      {THEMES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {renderFormatControls()}

                <label className="block">
                  <span className="font-semibold block mb-1">Chapitres à générer (un par ligne)</span>
                  <textarea
                    rows={4}
                    value={chaptersRaw}
                    onChange={(e) => setChaptersRaw(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
                  />
                </label>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input type="checkbox" checked={includeToc} onChange={(e) => setIncludeToc(e.target.checked)} />
                    Inclure un sommaire automatique
                  </label>
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeExercises}
                      onChange={(e) => setIncludeExercises(e.target.checked)}
                    />
                    Inclure des encadrés exercices par chapitre
                  </label>
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeGlossary}
                      onChange={(e) => setIncludeGlossary(e.target.checked)}
                    />
                    Inclure un glossaire final
                  </label>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => void handleCreateGuided()}
                    className="px-5 py-2.5 rounded-xl bs-win-primary font-semibold"
                  >
                    Générer la structure et ouvrir l’éditeur
                  </button>
                </div>
              </div>
            )}

            {mode === 'blank' && (
              <div className="bs-win-card rounded-2xl p-5 space-y-4 text-xs">
                <label className="block">
                  <span className="font-semibold block mb-1">Titre du document vierge</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Auteur</span>
                  <input
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Thème initial</span>
                  <select
                    value={themeId}
                    onChange={(e) => setThemeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bs-win-inset outline-none cursor-pointer"
                  >
                    {THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                {renderFormatControls()}
                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => void handleCreateBlank()}
                    className="px-5 py-2.5 rounded-xl bs-win-primary font-semibold"
                  >
                    Créer le document vierge
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
