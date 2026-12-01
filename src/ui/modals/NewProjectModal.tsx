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
          className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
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
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPageOrientation('portrait')}
            className={`py-2 rounded-lg border font-semibold transition ${
              pageOrientation === 'portrait'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500'
            }`}
          >
            Portrait
          </button>
          <button
            type="button"
            onClick={() => setPageOrientation('landscape')}
            className={`py-2 rounded-lg border font-semibold transition ${
              pageOrientation === 'landscape'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500'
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
              className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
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
              className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
            />
          </label>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="w-full max-w-5xl max-h-[90vh] rounded-3xl border border-[var(--bs-border)] bg-[var(--bs-surface)] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-7 py-5 border-b border-[var(--bs-border)] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2.5">
              <BookPlus className="w-5 h-5 text-blue-600" />
              Nouveau projet éditorial
            </h2>
            <p className="text-xs text-[var(--bs-muted)] mt-0.5">
              Choisissez une catégorie, un modèle prêt à l’emploi, une structure générée ou importez un fichier.
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-[var(--bs-surface-alt)] transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          {/* Colonne des 12 catégories */}
          <aside className="md:col-span-4 border-r border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/60 p-4 overflow-y-auto space-y-1.5">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition ${
                selectedCategory === 'all' ? 'bg-blue-600 text-white' : 'hover:bg-slate-200/60 dark:hover:bg-slate-700/50'
              }`}
            >
              Toutes les catégories (12)
            </button>
            {PROJECT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setThemeId(cat.defaultThemeId);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg transition ${
                  selectedCategory === cat.id
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-200/60 dark:hover:bg-slate-700/50'
                }`}
              >
                <div className="text-xs font-semibold">{cat.label}</div>
                <div className={`text-[10px] truncate ${selectedCategory === cat.id ? 'text-blue-100' : 'text-[var(--bs-muted)]'}`}>
                  {cat.description}
                </div>
              </button>
            ))}
          </aside>

          {/* Zone principale de sélection */}
          <div className="md:col-span-8 p-5 overflow-y-auto flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setMode('templates')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                  mode === 'templates'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                    : 'border-[var(--bs-border)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> Modèles préconçus
              </button>
              <button
                onClick={() => setMode('guided')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                  mode === 'guided'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                    : 'border-[var(--bs-border)]'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" /> Structure générée / IA
              </button>
              <button
                onClick={() => {
                  setMode('blank');
                  if (title === 'Mon Nouvel Ouvrage') setTitle('Document vierge');
                  if (author === 'Prénom Nom') setAuthor('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                  mode === 'blank'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                    : 'border-[var(--bs-border)]'
                }`}
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Document vierge
              </button>
              <button
                onClick={onImportClick}
                className="ml-auto px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-[var(--bs-border)] hover:border-blue-500"
              >
                <Upload className="w-3.5 h-3.5" /> Importer DOCX / PDF / TXT
              </button>
            </div>

            {mode === 'templates' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(visibleTemplates.length > 0 ? visibleTemplates : PROJECT_TEMPLATES).map((tpl) => (
                  <div
                    key={tpl.id}
                    onClick={async () => {
                      await createNewProject(tpl.build());
                      onClose();
                    }}
                    className="cursor-pointer rounded-xl border border-[var(--bs-border)] p-4 hover:border-blue-600 hover:shadow-md transition flex flex-col justify-between gap-2"
                  >
                    <div>
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-blue-600 mb-1.5">
                        {tpl.badge}
                      </span>
                      <h4 className="text-sm font-bold">{tpl.name}</h4>
                      <p className="text-xs text-[var(--bs-muted)] mt-1">{tpl.description}</p>
                    </div>
                    <span className="text-xs font-semibold text-blue-600">Créer avec ce modèle →</span>
                  </div>
                ))}
              </div>
            )}

            {mode === 'guided' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-semibold block mb-1">Titre du livre / manuel</span>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold block mb-1">Auteur</span>
                    <input
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-semibold block mb-1">Sous-titre</span>
                    <input
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold block mb-1">Thème graphique</span>
                    <select
                      value={themeId}
                      onChange={(e) => setThemeId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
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
                    className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  />
                </label>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 font-medium">
                    <input type="checkbox" checked={includeToc} onChange={(e) => setIncludeToc(e.target.checked)} />
                    Inclure un sommaire automatique
                  </label>
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={includeExercises}
                      onChange={(e) => setIncludeExercises(e.target.checked)}
                    />
                    Inclure des encadrés exercices par chapitre
                  </label>
                  <label className="flex items-center gap-2 font-medium">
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
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    Générer la structure et ouvrir l’éditeur
                  </button>
                </div>
              </div>
            )}

            {mode === 'blank' && (
              <div className="space-y-3 text-xs">
                <label className="block">
                  <span className="font-semibold block mb-1">Titre du document vierge</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Auteur</span>
                  <input
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Thème initial</span>
                  <select
                    value={themeId}
                    onChange={(e) => setThemeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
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
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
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
