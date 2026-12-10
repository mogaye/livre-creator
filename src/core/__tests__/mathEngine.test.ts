import { describe, expect, it } from 'vitest';
import {
  containsMathExpression,
  estimateEquationHeightMm,
  extractMathFromDomElement,
  normalizeMathToLatex,
  parseStandaloneEquationLine,
  renderKatexHtml,
  splitTextIntoMathSegments,
} from '../editorial/mathEngine';
import { domToMathPlainText, domToTextRuns, runsToEditableHtml } from '../editorial/inlineRichText';
import { parseRichContentToNovelBlocks, reorganizePastedContentToCleanHtml, unwrapMathWidgetsFromHtml } from '../import/richTextParser';
import type { TextRun } from '../model/types';

describe('Math Engine & Auto-Equation Rendering', () => {
  it('preserves LaTeX formulas faithfully and converts Unicode/ASCII standalone equations', () => {
    const quadratic = '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}';
    expect(normalizeMathToLatex(quadratic)).toBe(quadratic);

    const parsedLatex = parseStandaloneEquationLine(`$$${quadratic}$$`);
    expect(parsedLatex).not.toBeNull();
    expect(parsedLatex!.latex).toBe(quadratic);
    expect(parsedLatex!.displayMode).toBe(true);

    const unicodeEq = 'x = (-b ± √(b² - 4ac)) / (2a)';
    const parsedUnicode = parseStandaloneEquationLine(unicodeEq);
    expect(parsedUnicode).not.toBeNull();
    expect(parsedUnicode!.latex).toContain('\\frac');
    expect(parsedUnicode!.latex).toContain('\\pm');
    expect(parsedUnicode!.latex).toContain('\\sqrt');

    const katexOut = renderKatexHtml(quadratic, true);
    expect(katexOut).toContain('katex');
    expect(katexOut).toContain('mfrac');
  });

  it('does not misclassify ordinary French prose sentences as standalone equations', () => {
    expect(parseStandaloneEquationLine('Chapitre 1 : L’équation du second degré')).toBeNull();
    expect(parseStandaloneEquationLine('Ligne 1 : Le voyageur traversa la vallée.')).toBeNull();
    expect(parseStandaloneEquationLine('a, b, c ∈ ℝ — Discriminant réel Δ')).toBeNull();
    expect(parseStandaloneEquationLine('Si a ≠ 0, $x = \\frac{-b}{2a}$')).toBeNull();
    expect(containsMathExpression('Une phrase normale sans formule mathématique.')).toBe(false);

    const mixedSegs = splitTextIntoMathSegments('Si a ≠ 0, $x = \\frac{-b}{2a}$');
    expect(mixedSegs).toHaveLength(2);
    expect(mixedSegs[0]).toEqual({ type: 'text', text: 'Si a ≠ 0, ' });
    expect(mixedSegs[1].type).toBe('math');
    expect(mixedSegs[1].latex).toBe('x = \\frac{-b}{2a}');
  });

  it('splits mixed text and inline math accurately while preserving surrounding prose', () => {
    const line = 'Les solutions sont $x_1 = \\frac{-b + \\sqrt{\\Delta}}{2a}$ et $E = mc^2$.';
    expect(containsMathExpression(line)).toBe(true);
    const segs = splitTextIntoMathSegments(line);
    const mathSegs = segs.filter((s) => s.type === 'math');
    expect(mathSegs).toHaveLength(2);
    expect(mathSegs[0].latex).toContain('\\frac');
    expect(mathSegs[1].latex).toBe('E = mc^2');
  });

  it('extracts LaTeX from KaTeX DOM annotations and MathML clipboard elements', () => {
    const katexWrapper = document.createElement('span');
    katexWrapper.className = 'katex-display';
    katexWrapper.innerHTML =
      '<span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}</annotation></semantics></math></span></span>';
    const extractedKatex = extractMathFromDomElement(katexWrapper);
    expect(extractedKatex).toEqual({
      latex: '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
      displayMode: true,
    });

    const mathMlEl = document.createElement('div');
    mathMlEl.innerHTML = '<math display="block"><mfrac><mi>a</mi><mi>b</mi></mfrac></math>';
    const extractedMathMl = extractMathFromDomElement(mathMlEl.firstElementChild!);
    expect(extractedMathMl).toEqual({
      latex: '\\frac{a}{b}',
      displayMode: true,
    });
  });

  it('round-trips math atoms in editable HTML without duplicating rendered KaTeX text', () => {
    const runs: TextRun[] = [
      { text: 'Résultat : ', bold: true },
      { text: '$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$ pour $a \\ne 0$.' },
    ];
    const html = runsToEditableHtml(runs);
    expect(html).toContain('data-bs-math=');
    expect(html).toContain('katex');

    const el = document.createElement('div');
    el.innerHTML = html;

    const roundTrippedRuns = domToTextRuns(el);
    expect(roundTrippedRuns[0]).toEqual({ text: 'Résultat : ', bold: true });
    expect(roundTrippedRuns[1].text).toBe('$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$ pour $a \\ne 0$.');
    expect(domToMathPlainText(el)).toBe('Résultat : $\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$ pour $a \\ne 0$.');
  });

  it('reorganizes disorganized pasted text with headings, lists, quotes, and standalone equations before import', () => {
    const messyPlain = [
      'Chapitre 1 : Équations du second degré',
      '   ',
      '1. Définition générale :',
      'Un   polynôme    du second degré s’écrit ax² + bx + c = 0.',
      '$$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$',
      '- Calculer d’abord Δ = b² - 4ac',
      '- Vérifier le signe de Δ',
      '> Toujours vérifier si a ≠ 0 avant de diviser par 2a.',
    ].join('\n');

    const organizedHtml = reorganizePastedContentToCleanHtml('', messyPlain, {
      detectChapters: true,
      renderMathWidgets: true,
    });
    expect(organizedHtml).toContain('<h1>Chapitre 1 : Équations du second degré</h1>');
    expect(organizedHtml).toContain('<ul>');
    expect(organizedHtml).toContain('<blockquote>');
    expect(organizedHtml).toContain('data-bs-math="$$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$"');
    expect(organizedHtml).toContain('katex');

    const unwrapped = unwrapMathWidgetsFromHtml(organizedHtml);
    const parsed = parseRichContentToNovelBlocks(unwrapped, messyPlain, {
      sectionId: 'sec_1',
      detectChapters: true,
      extractEquations: true,
      reorganize: true,
    });

    expect(parsed.chapters).toHaveLength(1);
    expect(parsed.equationCount).toBeGreaterThanOrEqual(1);
    expect(parsed.listCount).toBe(2);
    expect(parsed.blocks.some((b) => b.type === 'equation' && b.equation?.latex.includes('\\frac{-b'))).toBe(true);
    expect(parsed.blocks.some((b) => b.styleId === 'quote')).toBe(true);
  });

  it('allocates taller height for fractions/matrices than single-line equations', () => {
    expect(estimateEquationHeightMm('E = mc^2')).toBeLessThan(estimateEquationHeightMm('\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'));
    expect(estimateEquationHeightMm('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}')).toBeGreaterThanOrEqual(24);
  });

  it('automatically converts inline powers, exponents, and sequence notations (Un, Un+1, U0) without $ delimiters', () => {
    const powerLine = 'Calculer x^2 + 3x et a^{n+1} pour 10^-3 ou e^(-x) et E = mc².';
    expect(containsMathExpression(powerLine)).toBe(true);
    const powerSegs = splitTextIntoMathSegments(powerLine);
    const powerMath = powerSegs.filter((s) => s.type === 'math');
    expect(powerMath.length).toBe(5);
    expect(powerMath[0].latex).toBe('x^2 + 3x');
    expect(powerMath[1].latex).toBe('a^{n+1}');
    expect(powerMath[2].latex).toBe('10^{-3}');
    expect(powerMath[3].latex).toBe('e^{-x}');
    expect(powerMath[4].latex).toBe('E = mc^{2}');

    const seqLine = 'La suite (Un) est définie par Un+1 = 2Un + 3 et U0 = 1, soit U_n = 2^n + 1.';
    expect(containsMathExpression(seqLine)).toBe(true);
    const seqSegs = splitTextIntoMathSegments(seqLine);
    const seqMath = seqSegs.filter((s) => s.type === 'math');
    expect(seqMath.some((s) => s.latex === '(U_{n})')).toBe(true);
    expect(seqMath.some((s) => s.latex === 'U_{n+1} = 2U_{n} + 3')).toBe(true);
    expect(seqMath.some((s) => s.latex === 'U_{0} = 1')).toBe(true);
    expect(seqMath.some((s) => s.latex === 'U_n = 2^n + 1')).toBe(true);

    const standaloneSeq = parseStandaloneEquationLine('Un+1 = 2Un + 3');
    expect(standaloneSeq).not.toBeNull();
    expect(standaloneSeq!.latex).toBe('U_{n+1} = 2U_{n} + 3');

    expect(renderKatexHtml('U_{n+1} = 2U_{n} + 3', false)).toContain('msupsub');
    expect(renderKatexHtml('10^{-3}', false)).toContain('msupsub');
  });

  it('never misclassifies ordinary French "Un" / "un", ordinals, or paper codes as math', () => {
    expect(containsMathExpression('Un élève a trouvé un livre de format A4.')).toBe(false);
    expect(containsMathExpression('Soit un triangle quelconque au 1er rang.')).toBe(false);
    expect(parseStandaloneEquationLine('Un élève travaille')).toBeNull();
    expect(parseStandaloneEquationLine('Un cas simple')).toBeNull();
  });

  it('converts pasted HTML <sup> and <sub> math into LaTeX scripts while keeping French ordinals intact', () => {
    const html =
      '<p>Au 1<sup>er</sup> rang, la suite vérifie U<sub>n+1</sub> = 2U<sub>n</sub> + x<sup>2</sup> et 10<sup>-3</sup>.</p>';
    const organized = reorganizePastedContentToCleanHtml(html, '', {
      detectChapters: false,
      renderMathWidgets: true,
    });
    expect(organized).toContain('1<sup>er</sup>');
    expect(organized).toContain('katex');
    expect(organized).toContain('data-bs-math="U_{n+1} = 2U_{n} + x^{2}"');
    expect(organized).toContain('data-bs-math="10^{-3}"');

    const parsed = parseRichContentToNovelBlocks(
      '<p>U<sub>n+1</sub> = 2U<sub>n</sub> + 1</p>',
      '',
      { sectionId: 'sec_1', detectChapters: false, extractEquations: true }
    );
    expect(parsed.equationCount).toBe(1);
    expect(parsed.blocks[0].type).toBe('equation');
    expect(parsed.blocks[0].equation?.latex).toBe('U_{n+1} = 2U_{n} + 1');
    expect(parsed.blocks[0].equation?.frameStyle ?? 'none').toBe('none');
  });

  it('splits consecutive $$...$$ and KaTeX display equations separately and never boxes "sur \\mathbb{N}"', () => {
    const concatenated = '$$u_{n+1} - u_n = (n^2+5n+4)-(n^2+3n)$$$$u_{n+1} - u_n = 2n+4$$';
    expect(parseStandaloneEquationLine(concatenated)).toBeNull();

    const parsedConcat = parseRichContentToNovelBlocks('', concatenated, {
      sectionId: 'sec_1',
      detectChapters: false,
      extractEquations: true,
    });
    expect(parsedConcat.equationCount).toBe(2);
    expect(parsedConcat.blocks.filter((b) => b.type === 'equation')).toHaveLength(2);

    const katexHtmlPaste =
      '<p><span class="katex-display"><span class="katex"><math><annotation encoding="application/x-tex">u_{n+1} - u_n = (n^2+5n+4)-(n^2+3n)</annotation></math></span></span><span class="katex-display"><span class="katex"><math><annotation encoding="application/x-tex">u_{n+1} - u_n = 2n + 4</annotation></math></span></span></p>';
    const parsedHtml = parseRichContentToNovelBlocks(katexHtmlPaste, '', {
      sectionId: 'sec_1',
      detectChapters: false,
      extractEquations: true,
    });
    expect(parsedHtml.equationCount).toBe(2);

    expect(parseStandaloneEquationLine('$$sur \\mathbb{N}$$')).toBeNull();
    const proseDisplayPaste =
      '<p><span class="katex-display"><span class="katex"><math><annotation encoding="application/x-tex">sur \\mathbb{N}</annotation></math></span></span></p>';
    const parsedProseMath = parseRichContentToNovelBlocks(proseDisplayPaste, '', {
      sectionId: 'sec_1',
      detectChapters: false,
      extractEquations: true,
    });
    expect(parsedProseMath.equationCount).toBe(0);
    expect(parsedProseMath.blocks[0].type).toBe('paragraph');
    const fullTxt = parsedProseMath.blocks[0].runs.map((r) => r.text).join('');
    expect(fullTxt).toContain('sur ');
    expect(fullTxt).toContain('$\\mathbb{N}$');
  });
});


