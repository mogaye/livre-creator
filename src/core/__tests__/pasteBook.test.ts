import { describe, expect, it } from 'vitest';
import {
  parseRichContentToNovelBlocks,
  plainTextToCleanHtml,
  sanitizePastedHtml,
} from '../import/richTextParser';
import {
  domToTextRuns,
  runsToEditableHtml,
  splitRunsAtOffset,
} from '../editorial/inlineRichText';
import { createPureBlankDocument } from '../model/defaults';
import { paginateDocument } from '../layout/paginator';
import type { TextRun } from '../model/types';

describe('Rich Text & Novel Paste Engine', () => {
  it('preserves bold, italic, underline and line breaks from pasted HTML', () => {
    const rawHtml = `
      <b style="font-weight:normal" id="docs-guid">
        <p>Chapitre 1 : L'aube</p>
        <p>Un texte <span style="font-weight:700">en gras</span>, <span style="font-style:italic">en italique</span> et <span style="text-decoration:underline">souligné</span>.<br>Retour à la ligne exact.</p>
      </b>
    `;
    const clean = sanitizePastedHtml(rawHtml);
    const parsed = parseRichContentToNovelBlocks(clean, '', {
      sectionId: 'sec_1',
      detectChapters: true,
    });

    expect(parsed.chapters).toHaveLength(1);
    expect(parsed.chapters[0].title).toBe("Chapitre 1 : L'aube");
    expect(parsed.blocks).toHaveLength(2);

    const para = parsed.blocks[1];
    expect(para.runs.find((r) => r.text === 'en gras')?.bold).toBe(true);
    expect(para.runs.find((r) => r.text === 'en italique')?.italic).toBe(true);
    expect(para.runs.find((r) => r.text === 'souligné')?.underline).toBe(true);
    expect(para.runs.some((r) => r.text.includes('\nRetour à la ligne exact.'))).toBe(true);
  });

  it('does not treat multi-line paragraphs with <br> starting with Chapitre as a heading', () => {
    const html = '<p>Chapitre 1<br>Il ouvrit la porte doucement sans faire de bruit.</p>';
    const parsed = parseRichContentToNovelBlocks(html, '', {
      sectionId: 'sec_1',
      detectChapters: true,
    });
    expect(parsed.chapters).toHaveLength(0);
    expect(parsed.blocks[0].type).toBe('paragraph');
  });

  it('parses plain text markdown formatting and auto-paginates across multiple pages', () => {
    const lines = [
      'Prologue',
      'Voici du **gras**, du *italique* et du __souligné__.',
      ...Array.from({ length: 80 }, (_, i) => `Ligne ${i + 1} : Le voyageur traversa la vallée brumeuse avant la tombée du soir.`),
    ].join('\n');

    const cleanHtml = plainTextToCleanHtml(lines);
    const doc = createPureBlankDocument('Mon Roman', 'litterature', 'elegant', 'Auteur');
    const parsed = parseRichContentToNovelBlocks(cleanHtml, lines, {
      sectionId: doc.sections[0].id,
      detectChapters: true,
    });

    expect(parsed.chapters).toHaveLength(1);
    expect(parsed.blocks[1].runs.find((r) => r.text === 'gras')?.bold).toBe(true);
    expect(parsed.blocks[1].runs.find((r) => r.text === 'italique')?.italic).toBe(true);
    expect(parsed.blocks[1].runs.find((r) => r.text === 'souligné')?.underline).toBe(true);

    doc.chapters = parsed.chapters;
    doc.flow = parsed.blocks;
    const layout = paginateDocument(doc);
    expect(layout.pages.length).toBeGreaterThanOrEqual(2);
  });

  it('round-trips inline rich runs through editable HTML and preserves formatting after word deletion', () => {
    const runs: TextRun[] = [
      { text: 'Le vieux ' },
      { text: 'château', bold: true },
      { text: ' semblait ' },
      { text: 'endormi', italic: true },
      { text: ' sous la ' },
      { text: 'lune', underline: true },
      { text: '.\nDeuxième ligne.' },
    ];

    const html = runsToEditableHtml(runs);
    const el = document.createElement('div');
    el.innerHTML = html;

    expect(domToTextRuns(el)).toEqual(runs);

    // Simuler la suppression du mot "semblait " dans le DOM éditable
    el.innerHTML = html.replace(' semblait ', ' ');
    const afterDelete = domToTextRuns(el);
    expect(afterDelete.map((r) => r.text).join('')).toBe('Le vieux château endormi sous la lune.\nDeuxième ligne.');
    expect(afterDelete.find((r) => r.text === 'château')?.bold).toBe(true);
    expect(afterDelete.find((r) => r.text === 'endormi')?.italic).toBe(true);
    expect(afterDelete.find((r) => r.text === 'lune')?.underline).toBe(true);
  });

  it('splits runs cleanly at arbitrary character offsets for Enter key handling', () => {
    const runs: TextRun[] = [
      { text: 'Bonjour ' },
      { text: 'monde', bold: true, italic: true },
      { text: ' entier' },
    ];
    const { before, after } = splitRunsAtOffset(runs, 10);
    expect(before).toEqual([
      { text: 'Bonjour ' },
      { text: 'mo', bold: true, italic: true },
    ]);
    expect(after).toEqual([
      { text: 'nde', bold: true, italic: true },
      { text: ' entier' },
    ]);
  });

  it('analyzes pasted text deeply: detects parts, chapters, outlines, underlines, colors, bolds, bullets, numbering, and callouts', async () => {
    const { analyzeAndBeautifyPastedContent } = await import('../import/editorialTextAnalyzer');
    const { getThemeById } = await import('../themes/themes');
    const theme = getThemeById('pedagogical' in {} ? 'pedagogique' : 'pedagogique');

    const rawText = [
      'Partie I : Fondements du raisonnement',
      'Chapitre 1 : Méthodologie',
      'Introduction',
      'On appelle axiome fondamental une proposition admise sans démonstration.',
      'Les étapes clés : 1) observer les faits ; 2) formuler une hypothèse ; 3) valider par le calcul.',
      'Définition : Une démonstration rigoureuse relie chaque étape par implication logique.',
      'Attention : Il faut impérativement vérifier les hypothèses de départ.',
      '- Premier élément à vérifier',
      '- Deuxième élément essentiel',
      '$$E = mc^2$$',
    ].join('\n');

    const result = analyzeAndBeautifyPastedContent('', rawText, {
      sectionId: 'sec_1',
      theme,
      colorProfile: 'pedagogical',
    });

    expect(result.stats.partsCount).toBe(1);
    expect(result.stats.chaptersCount).toBe(2); // 1 Partie + 1 Chapitre enregistrés dans chapters
    expect(result.stats.outlinesCount).toBeGreaterThanOrEqual(1);
    expect(result.stats.calloutsCount).toBe(2); // Définition + Attention
    expect(result.stats.listItemsCount).toBe(5); // 3 numérotés + 2 puces
    expect(result.stats.underlinedCount).toBeGreaterThanOrEqual(2);
    expect(result.stats.coloredCount).toBeGreaterThanOrEqual(3);
    expect(result.stats.boldedCount).toBeGreaterThanOrEqual(3);
    expect(result.stats.equationsCount).toBe(1);
    expect(result.outline.some((o) => o.kind === 'part')).toBe(true);
    expect(result.outline.some((o) => o.kind === 'chapter')).toBe(true);
    expect(result.outline.some((o) => o.kind === 'section')).toBe(true);
    expect(result.outline.some((o) => o.kind === 'callout')).toBe(true);
  });

  it('detects HTML, Markdown pipe, TSV, and semicolon tables and enriches them cleanly', async () => {
    const { analyzeAndBeautifyPastedContent } = await import('../import/editorialTextAnalyzer');
    const { getThemeById } = await import('../themes/themes');
    const theme = getThemeById('pedagogique');

    // 1) HTML table (Word / Google Docs)
    const htmlTable = `
      <table>
        <thead><tr><th>Notion</th><th>Statut</th><th>Score</th></tr></thead>
        <tbody>
          <tr><td>Clarté</td><td>Essentiel</td><td>95 %</td></tr>
          <tr><td>Rythme</td><td>Important</td><td>80 %</td></tr>
        </tbody>
      </table>
    `;
    const htmlParsed = parseRichContentToNovelBlocks(sanitizePastedHtml(htmlTable), '', {
      sectionId: 'sec_1',
    });
    expect(htmlParsed.tableCount).toBe(1);
    expect(htmlParsed.blocks[0].type).toBe('table');
    expect(htmlParsed.blocks[0].table?.rows).toHaveLength(3);
    expect(htmlParsed.blocks[0].table?.headerRows).toBe(1);

    // 2) Markdown pipe table + TSV + semicolon table in plain text
    const mixedPlain = [
      'Chapitre 1 : Données comparatives',
      '',
      '| Critère | Méthode | Taux |',
      '| :--- | :---: | ---: |',
      '| Structure | Analyse complète | 92 % |',
      '| Lisibilité | Attention au contraste | 88 % |',
      '',
      'Produit\tCatégorie\tPrix',
      'Cahier\tPapeterie\t12 €',
      'Manuel\tÉdition\t28 €',
      '',
      'Trimestre;Objectif;Réalisation',
      'T1;Découverte;100 %',
      'T2;Consolidation;85 %',
    ].join('\n');

    const analyzed = analyzeAndBeautifyPastedContent('', mixedPlain, {
      sectionId: 'sec_1',
      theme,
      colorProfile: 'pedagogical',
    });

    expect(analyzed.stats.tablesCount).toBe(3);
    const tableBlocks = analyzed.blocks.filter((b) => b.type === 'table');
    expect(tableBlocks).toHaveLength(3);

    // Markdown pipe table preserves alignments + right-aligns numeric cells without breaking white header text
    const mdTable = tableBlocks[0].table!;
    expect(mdTable.preset).toBe('pedagogical');
    expect(mdTable.rows[0][0].runs.every((r) => !r.color)).toBe(true);
    expect(mdTable.rows[1][1].align).toBe('center');
    expect(mdTable.rows[1][2].align).toBe('right');
    expect(mdTable.rows[2][1].runs.some((r) => r.text.toLowerCase().includes('attention') && r.bold && r.color)).toBe(true);

    // TSV table & semicolon table parsed cleanly
    expect(tableBlocks[1].table?.rows).toHaveLength(3);
    expect(tableBlocks[1].table?.rows[1][2].align).toBe('right');
    expect(tableBlocks[2].table?.rows).toHaveLength(3);

    // Outline & highlights include detected tables
    expect(analyzed.outline.filter((o) => o.kind === 'table')).toHaveLength(3);
    expect(analyzed.highlights.some((h) => h.includes('3 tableau(x)'))).toBe(true);
  });
});

