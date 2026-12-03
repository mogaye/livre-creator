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
});
