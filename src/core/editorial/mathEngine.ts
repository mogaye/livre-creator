import katex from 'katex';

export interface MathSegment {
  type: 'text' | 'math';
  text: string;
  raw?: string;
  latex?: string;
  displayMode?: boolean;
}

const LATEX_MATH_CMD_RE =
  /\\(?:frac|dfrac|tfrac|cfrac|sqrt|sum|int|iint|iiint|oint|prod|coprod|lim|limsup|liminf|binom|tbinom|dbinom|vec|overrightarrow|overleftarrow|overline|underline|hat|widehat|tilde|widetilde|bar|dot|ddot|begin\{(?:equation\*?|align\*?|aligned|gather\*?|gathered|cases|pmatrix|bmatrix|vmatrix|Vmatrix|matrix|split|array)\}|left|right|pm|mp|times|div|cdot|ast|star|circ|bullet|le|leq|ge|geq|ne|neq|approx|equiv|sim|simeq|cong|propto|infty|partial|nabla|forall|exists|nexists|in|notin|ni|subset|subseteq|supset|supseteq|cup|cap|setminus|emptyset|varnothing|to|rightarrow|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|iff|implies|mapsto|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|varpi|rho|varrho|sigma|varsigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Upsilon|Phi|Psi|Omega|mathbb|mathcal|mathbf|mathrm|mathit|mathsf|text|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp|det|dim|ker|gcd|max|min|sup|inf)\b/;

const ALLOWED_MATH_WORDS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh',
  'ln', 'log', 'exp', 'lim', 'sup', 'inf', 'max', 'min',
  'det', 'dim', 'ker', 'mod', 'gcd', 'pgcd', 'ppcm', 'arg',
  'deg', 'sgn', 'abs', 'sqrt', 'frac', 'dx', 'dy', 'dz', 'dt', 'du', 'dv',
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'theta', 'lambda', 'mu',
  'pi', 'rho', 'sigma', 'tau', 'phi', 'psi', 'omega',
  'Delta', 'Sigma', 'Omega', 'Pi', 'Gamma', 'Lambda', 'Theta', 'Phi', 'Psi',
]);

const FRENCH_PROSE_STOP_WORDS = new Set([
  'sur', 'par', 'dans', 'avec', 'pour', 'sous', 'sans', 'vers', 'chez', 'entre',
  'donc', 'alors', 'mais', 'car', 'est', 'sont', 'soit', 'une', 'des', 'les',
  'aux', 'pas', 'qui', 'que', 'où', 'en', 'au', 'du', 'de', 'la', 'le', 'un',
  'et', 'ou', 'si', 'ni', 'ce', 'se', 'sa', 'son', 'ses', 'mon', 'ton', 'nos',
  'vos', 'ont', 'fit', 'fut', 'cas', 'fin', 'mot', 'nom', 'loi', 'but', 'tout',
  'tous', 'plus', 'hors', 'peu', 'bon', 'bas', 'haut', 'ans', 'age', 'jeu', 'vie',
  'oui', 'non', 'cet', 'ces', 'or', 'là', 'ici', 'via',
]);

const UNICODE_SUPER_MAP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁼': '=', '⁽': '(', '⁾': ')', 'ⁿ': 'n', 'ⁱ': 'i',
};

const UNICODE_SUB_MAP: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '-', '₌': '=', '₍': '(', '₎': ')',
  'ₐ': 'a', 'ₑ': 'e', 'ₒ': 'o', 'ₓ': 'x', 'ₙ': 'n', 'ᵢ': 'i', 'ⱼ': 'j', 'ₖ': 'k',
};

const UNICODE_SYMBOL_TO_LATEX: [RegExp, string][] = [
  [/±/g, '\\pm '],
  [/∓/g, '\\mp '],
  [/×/g, '\\times '],
  [/÷/g, '\\div '],
  [/·/g, '\\cdot '],
  [/≤/g, '\\le '],
  [/≥/g, '\\ge '],
  [/≠/g, '\\ne '],
  [/≈/g, '\\approx '],
  [/≡/g, '\\equiv '],
  [/∝/g, '\\propto '],
  [/∞/g, '\\infty '],
  [/∂/g, '\\partial '],
  [/∇/g, '\\nabla '],
  [/∀/g, '\\forall '],
  [/∃/g, '\\exists '],
  [/∈/g, '\\in '],
  [/∉/g, '\\notin '],
  [/⊂/g, '\\subset '],
  [/⊆/g, '\\subseteq '],
  [/∪/g, '\\cup '],
  [/∩/g, '\\cap '],
  [/∅/g, '\\emptyset '],
  [/→/g, '\\to '],
  [/←/g, '\\leftarrow '],
  [/↔/g, '\\leftrightarrow '],
  [/⇒/g, '\\Rightarrow '],
  [/⇐/g, '\\Leftarrow '],
  [/⇔/g, '\\Leftrightarrow '],
  [/∫/g, '\\int '],
  [/∑/g, '\\sum '],
  [/∏/g, '\\prod '],
  [/−/g, '-'],
  [/α/g, '\\alpha '],
  [/β/g, '\\beta '],
  [/γ/g, '\\gamma '],
  [/δ/g, '\\delta '],
  [/ε/g, '\\varepsilon '],
  [/ζ/g, '\\zeta '],
  [/η/g, '\\eta '],
  [/θ/g, '\\theta '],
  [/λ/g, '\\lambda '],
  [/μ/g, '\\mu '],
  [/π/g, '\\pi '],
  [/ρ/g, '\\rho '],
  [/σ/g, '\\sigma '],
  [/τ/g, '\\tau '],
  [/φ/g, '\\varphi '],
  [/ϕ/g, '\\phi '],
  [/χ/g, '\\chi '],
  [/ψ/g, '\\psi '],
  [/ω/g, '\\omega '],
  [/Δ/g, '\\Delta '],
  [/Σ/g, '\\Sigma '],
  [/Ω/g, '\\Omega '],
  [/Π/g, '\\Pi '],
  [/Γ/g, '\\Gamma '],
  [/Λ/g, '\\Lambda '],
  [/Θ/g, '\\Theta '],
  [/Φ/g, '\\Phi '],
  [/Ψ/g, '\\Psi '],
  [/ℝ/g, '\\mathbb{R}'],
  [/ℕ/g, '\\mathbb{N}'],
  [/ℤ/g, '\\mathbb{Z}'],
  [/ℚ/g, '\\mathbb{Q}'],
  [/ℂ/g, '\\mathbb{C}'],
];

function replaceUnicodeScripts(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    if (UNICODE_SUPER_MAP[input[i]]) {
      let group = '';
      while (i < input.length && UNICODE_SUPER_MAP[input[i]]) {
        group += UNICODE_SUPER_MAP[input[i]];
        i += 1;
      }
      out += `^{${group}}`;
      continue;
    }
    if (UNICODE_SUB_MAP[input[i]]) {
      let group = '';
      while (i < input.length && UNICODE_SUB_MAP[input[i]]) {
        group += UNICODE_SUB_MAP[input[i]];
        i += 1;
      }
      out += `_{${group}}`;
      continue;
    }
    out += input[i];
    i += 1;
  }
  return out;
}

function replaceUnicodeRadicals(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    if (input[i] === '√') {
      let j = i + 1;
      while (j < input.length && input[j] === ' ') j += 1;
      if (input[j] === '(') {
        let depth = 1;
        let k = j + 1;
        while (k < input.length && depth > 0) {
          if (input[k] === '(') depth += 1;
          else if (input[k] === ')') depth -= 1;
          k += 1;
        }
        if (depth === 0) {
          const inner = input.slice(j + 1, k - 1).trim();
          out += `\\sqrt{${replaceUnicodeRadicals(inner)}}`;
          i = k;
          continue;
        }
      }
      const rest = input.slice(j);
      const atomMatch = rest.match(/^([a-zA-Z0-9]+(?:\^\{[^}]+\}|\^[a-zA-Z0-9]|_\{[^}]+\}|_[a-zA-Z0-9])?)/);
      if (atomMatch) {
        out += `\\sqrt{${atomMatch[1]}}`;
        i = j + atomMatch[1].length;
        continue;
      }
      out += '\\sqrt';
      i += 1;
      continue;
    }
    out += input[i];
    i += 1;
  }
  return out;
}

function stripOuterParens(expr: string): string {
  const s = expr.trim();
  if (!s.startsWith('(') || !s.endsWith(')')) return s;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth += 1;
    else if (s[i] === ')') depth -= 1;
    if (depth === 0 && i < s.length - 1) {
      return s;
    }
  }
  return s.slice(1, -1).trim();
}

function convertTopLevelGroupedSlashToFrac(expr: string): string {
  const s = expr.trim();
  if (!s.includes('/') || /\\(?:frac|dfrac|tfrac|cfrac)\b/.test(s)) return s;

  // Split by top-level relational operators (=, \le, \ge, \ne, \approx, \equiv, <, >)
  const relParts: string[] = [];
  const relOps: string[] = [];
  let depthParen = 0;
  let depthBrace = 0;
  let lastStart = 0;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') depthParen += 1;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '{') depthBrace += 1;
    else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1);
    else if (depthParen === 0 && depthBrace === 0) {
      const rest = s.slice(i);
      const opMatch = rest.match(/^(?:=|<=|>=|!=|<|>|\\le\b|\\leq\b|\\ge\b|\\geq\b|\\ne\b|\\neq\b|\\approx\b|\\equiv\b|\\to\b|\\Rightarrow\b|\\Leftrightarrow\b)/);
      if (opMatch) {
        relParts.push(s.slice(lastStart, i));
        relOps.push(opMatch[0]);
        i += opMatch[0].length - 1;
        lastStart = i + 1;
      }
    }
  }
  relParts.push(s.slice(lastStart));

  const convertedParts = relParts.map((part) => {
    const p = part.trim();
    if (!p.includes('/')) return p;
    let dParen = 0;
    let dBrace = 0;
    let slashIdx = -1;
    let slashCount = 0;
    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      if (c === '(') dParen += 1;
      else if (c === ')') dParen = Math.max(0, dParen - 1);
      else if (c === '{') dBrace += 1;
      else if (c === '}') dBrace = Math.max(0, dBrace - 1);
      else if (c === '/' && dParen === 0 && dBrace === 0) {
        slashIdx = i;
        slashCount += 1;
      }
    }
    if (slashCount !== 1 || slashIdx <= 0 || slashIdx >= p.length - 1) return p;
    const rawNum = p.slice(0, slashIdx).trim();
    const rawDen = p.slice(slashIdx + 1).trim();
    // Only convert grouped or algebraic fractions so we respect plain "a/b" unless parenthesized or full equation
    const hasParens = rawNum.startsWith('(') || rawDen.startsWith('(');
    const hasMathCmd = /\\(?:sqrt|pm|times|cdot|sum|int)/.test(rawNum + rawDen) || /[\^_]/.test(rawNum + rawDen);
    if (!hasParens && !hasMathCmd) return p;
    const num = stripOuterParens(rawNum);
    const den = stripOuterParens(rawDen);
    if (!num || !den) return p;
    return `\\frac{${num}}{${den}}`;
  });

  let rebuilt = convertedParts[0];
  for (let i = 0; i < relOps.length; i++) {
    const op = relOps[i].startsWith('\\') ? ` ${relOps[i]} ` : ` ${relOps[i]} `;
    rebuilt += op + convertedParts[i + 1];
  }
  return rebuilt.replace(/\s{2,}/g, ' ').trim();
}

function normalizeMathScriptsSegment(segment: string): string {
  let out = segment;

  // 1) Parenthèses après ^ ou _ : x^(n+1) -> x^{n+1}, U_(n+1) -> U_{n+1}, e^(-x) -> e^{-x}
  out = out.replace(/([\^_])\(([^()]+)\)/g, '$1{$2}');

  // 2) Indices de suites implicites en contexte mathématique :
  //    Un+1 -> U_{n+1}, un-1 -> u_{n-1}, Vn+k -> V_{n+k}
  out = out.replace(
    /(?<![a-zA-Z\\])([UVWSuvws])n([+-](?:\d+|[ijkmpq]))(?![a-zA-Z0-9])/g,
    '$1_{n$2}'
  );
  //    U_n+1 (sans espace autour de + / -) -> U_{n+1}
  out = out.replace(
    /(?<![a-zA-Z\\])([UVWSuvws])_n([+-](?:\d+|[ijkmpq]))(?![a-zA-Z0-9])/g,
    '$1_{n$2}'
  );
  //    Un, un, Vn, Sn, Wn autonomes -> U_{n}, u_{n}, ...
  out = out.replace(
    /(?<![a-zA-Z\\])([UVWSuvws])n(?![a-zA-Z0-9_{])/g,
    '$1_{n}'
  );
  //    U0, U1, u0, V0, S0, x0, x1, y0 -> U_{0}, U_{1}, ...
  out = out.replace(
    /(?<![a-zA-Z\\])([UVWSuvwsxyzXY])(\d+)(?![a-zA-Z0-9_{])/g,
    '$1_{$2}'
  );

  // 3) Exposants/indices signés ou multi-caractères non accoladés :
  //    10^-3 -> 10^{-3}, e^-x -> e^{-x}, 2^10 -> 2^{10}, x^2n -> x^{2n}, U_10 -> U_{10}
  out = out.replace(
    /([\^_])([+-][a-zA-Z0-9]+|[a-zA-Z0-9]{2,})/g,
    '$1{$2}'
  );

  return out;
}

function normalizeMathSequencesAndScripts(expr: string): string {
  // Préserver les blocs \text{...}, \mathrm{...}, etc. intacts
  const parts = expr.split(/(\\(?:text|mathrm|mathsf|mathbf|textbf|textit)\{[^}]*\})/g);
  return parts
    .map((part, idx) => (idx % 2 === 1 ? part : normalizeMathScriptsSegment(part)))
    .join('');
}

export function normalizeMathToLatex(raw: string, options?: { convertGroupedSlash?: boolean }): string {
  let out = raw.trim();
  if (!out) return '';

  out = replaceUnicodeScripts(out);
  out = replaceUnicodeRadicals(out);
  out = normalizeMathSequencesAndScripts(out);
  for (const [re, rep] of UNICODE_SYMBOL_TO_LATEX) {
    out = out.replace(re, rep);
  }
  if (options?.convertGroupedSlash) {
    out = convertTopLevelGroupedSlashToFrac(out);
  }
  return out.replace(/[ \t]{2,}/g, ' ').trim();
}

function stripMathDelimiters(trimmed: string): { inner: string; hadExplicitDisplay: boolean; hadDelimiters: boolean } {
  if (
    trimmed.startsWith('$$') &&
    trimmed.endsWith('$$') &&
    trimmed.length > 4 &&
    trimmed.indexOf('$$', 2) === trimmed.length - 2
  ) {
    return { inner: trimmed.slice(2, -2).trim(), hadExplicitDisplay: true, hadDelimiters: true };
  }
  if (
    trimmed.startsWith('\\[') &&
    trimmed.endsWith('\\]') &&
    trimmed.length > 4 &&
    trimmed.indexOf('\\]', 2) === trimmed.length - 2
  ) {
    return { inner: trimmed.slice(2, -2).trim(), hadExplicitDisplay: true, hadDelimiters: true };
  }
  if (
    trimmed.startsWith('\\(') &&
    trimmed.endsWith('\\)') &&
    trimmed.length > 4 &&
    trimmed.indexOf('\\)', 2) === trimmed.length - 2
  ) {
    return { inner: trimmed.slice(2, -2).trim(), hadExplicitDisplay: false, hadDelimiters: true };
  }
  if (
    trimmed.startsWith('$') &&
    trimmed.endsWith('$') &&
    trimmed.length > 2 &&
    !trimmed.slice(1, -1).includes('$')
  ) {
    return { inner: trimmed.slice(1, -1).trim(), hadExplicitDisplay: false, hadDelimiters: true };
  }
  return { inner: trimmed, hadExplicitDisplay: false, hadDelimiters: false };
}

function hasDisallowedProseWords(expr: string): boolean {
  // Strip LaTeX commands (\frac, \text{...}, etc.) before checking bare alphabetic words
  const withoutLatex = expr
    .replace(/\\text\{[^}]*\}/g, ' ')
    .replace(/\\mathrm\{[^}]*\}/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ');
  const words = withoutLatex.match(/[A-Za-zÀ-ÖØ-öø-ÿ]{2,}/g) ?? [];
  let proseCount = 0;
  for (const w of words) {
    // Autoriser les notations de suites (Un, Vn, Sn, Wn, vn, sn, wn) avant le filtre des mots français
    if (/^[UVWSuvws]n$/.test(w) && w !== 'un') continue;
    const lower = w.toLowerCase();
    if (FRENCH_PROSE_STOP_WORDS.has(lower)) {
      proseCount += 1;
      continue;
    }
    if (ALLOWED_MATH_WORDS.has(w) || ALLOWED_MATH_WORDS.has(lower)) continue;
    // Allow short algebraic products like "ac", "dx", "ab", "xyz", "mc" if lowercase <= 3 chars
    if (/^[a-z]{2,3}$/.test(w)) continue;
    proseCount += 1;
  }
  return proseCount > 0;
}

const DISPLAY_PROSE_LEADIN_RE =
  /^(?:sur|dans|avec|pour|par|sous|sans|entre|vers|chez|donc|alors|car|mais|soit|soient|si|et|ou|comme|lorsque|quand|tout|tous|toute|toutes|chaque|quel|quelle|quels|quelles|où)\b\s+/i;

export function splitProsePrefixFromMath(expr: string): { prefix: string; math: string } | null {
  const m = expr.match(
    /^((?:sur|dans|avec|pour|par|sous|sans|entre|vers|chez|donc|alors|car|et|ou|soit)\s+)(.+)$/i
  );
  if (!m) return null;
  const rest = m[2].trim();
  if (!rest) return null;
  if (LATEX_MATH_CMD_RE.test(rest) || /[=^_±×÷≤≥≠≈∞√∫∑∏α-ωΑ-Ωℝℕℤℚℂ]/.test(rest)) {
    return { prefix: m[1], math: rest };
  }
  return null;
}

export function looksLikeStandaloneMathEquation(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 500) return false;
  // Reject URLs, dates, times, file paths
  if (/https?:\/\/|^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}$|^\d{1,2}:\d{2}$/.test(trimmed)) return false;

  const { inner, hadExplicitDisplay, hadDelimiters } = stripMathDelimiters(trimmed);
  if (!inner) return false;

  if (hadExplicitDisplay) {
    // Reject prose-led short fragments wrapped in $$...$$ / \[...\] such as "$$sur \mathbb{N}$$" or "$$pour x > 0$$"
    const hasDisplayStructure =
      /\\begin\{(?:equation\*?|align\*?|aligned|gather\*?|gathered|cases|pmatrix|bmatrix|vmatrix|matrix|split|array)\}|\\\\/.test(inner);
    const hasRelation = /[=<>≤≥≠≈≡⇒⇔]|\\(?:le|leq|ge|geq|ne|neq|approx|equiv|Rightarrow|Leftrightarrow|iff|implies)\b/.test(inner);
    const hasTallOp = /\\(?:frac|dfrac|cfrac|sum|int|iint|iiint|oint|prod|lim|binom)\b/.test(inner);
    if (DISPLAY_PROSE_LEADIN_RE.test(inner) && !hasDisplayStructure && !(hasRelation && hasTallOp)) {
      return false;
    }
    if (hasDisallowedProseWords(inner) && !hasDisplayStructure && !hasRelation && !hasTallOp) {
      return false;
    }
    return true;
  }

  if (hadDelimiters) {
    return (
      LATEX_MATH_CMD_RE.test(inner) ||
      /[=^_±×÷≤≥≠≈∞√∫∑∏α-ωΑ-Ω]/.test(inner) ||
      (/[+\-*/]/.test(inner) && !hasDisallowedProseWords(inner))
    );
  }

  if (trimmed.includes('\n')) {
    if (/^\\begin\{(?:equation\*?|align\*?|aligned|gather\*?|gathered|cases|pmatrix|bmatrix|vmatrix|matrix|split|array)\}/.test(trimmed)) {
      return true;
    }
    return false;
  }

  // A line that contains inline math delimiters ($...$, \(...\), \[...\]) along with surrounding text
  // is a mixed prose+math line, NOT a single undelimited standalone equation.
  if (/(?:^|[^\\])\$/.test(inner) || /\\[\(\)\[\]]/.test(inner)) {
    return false;
  }

  // Reject lines starting with French prose sentence starters (e.g., "Si a ≠ 0, ...", "Pour tout x ...", "Un élève ...")
  if (/^(?:Si|Soit|Soient|On|Or|Car|Donc|Alors|Quand|Lorsque|Pour|Avec|Sans|Dans|Voici|Voilà|Calculer|Résoudre|Montrer|Démontrer|Déterminer|Exprimer|Étudier)\b\s+/i.test(inner)) {
    return false;
  }
  if (/^(?:Un|Une|Des|Les|Le|La)\s+[a-zà-ÿ]{2,}/i.test(inner)) {
    return false;
  }

  // Raw LaTeX equation on a single line without delimiters
  if (LATEX_MATH_CMD_RE.test(inner)) {
    // Make sure it's not a prose sentence containing a single inline LaTeX token
    return !hasDisallowedProseWords(inner);
  }

  // Natural / Unicode / ASCII equation on a single line without LaTeX commands
  if (hasDisallowedProseWords(inner)) return false;

  const hasRelationOrFullOp =
    /[=≤≥≠≈≡⇒⇔→∈∉]/.test(inner) ||
    (/[±×÷√∫∑∏]/.test(inner) && /[a-zA-Z0-9]/.test(inner)) ||
    /\([^()]+\)\s*\/\s*\([^()]+\)/.test(inner);

  const hasScriptWithMultiOp =
    (/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿⁱ₀₁₂₃₄₅₆₇₈₉]/.test(inner) || /[a-zA-Z0-9)\]]\s*[\^_]\s*[\{\(]?[a-zA-Z0-9+\-]/.test(inner)) &&
    /[+\-*/=]/.test(inner) &&
    !/^(?:[a-zA-Z0-9)\]]+[\^_](?:\{[^}]+\}|\([^()]+\)|[+-]?[a-zA-Z0-9]+)|[a-zA-Z0-9]+[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿⁱ₀₁₂₃₄₅₆₇₈₉]+)$/.test(inner);

  if (!hasRelationOrFullOp && !hasScriptWithMultiOp) return false;

  // Avoid treating plain "1 = 1" or "A = B" prose labels if they end with sentence punctuation
  if (/[.!?:;]$/.test(inner) && !/!$/.test(inner)) return false;

  return true;
}

export function parseStandaloneEquationLine(
  line: string
): { raw: string; latex: string; displayMode: true } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (!looksLikeStandaloneMathEquation(trimmed)) return null;

  const { inner, hadDelimiters } = stripMathDelimiters(trimmed);
  const latex = normalizeMathToLatex(inner, {
    convertGroupedSlash: !hadDelimiters || /\([^()]+\)\s*\/\s*\([^()]+\)/.test(inner) || /[√±²³]/.test(inner),
  });
  if (!latex) return null;
  return { raw: trimmed, latex, displayMode: true };
}

function consumeBalanced(str: string, start: number, openChar: string, closeChar: string): number {
  if (str[start] !== openChar) return start;
  let depth = 0;
  for (let i = start; i < str.length; i++) {
    if (str[i] === '\\') {
      i += 1;
      continue;
    }
    if (str[i] === openChar) depth += 1;
    else if (str[i] === closeChar) {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return str.length;
}

const UNICODE_SCRIPT_CHARS_RE = /^[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₙᵢⱼₖ]+/;
const STOP_PROSE_WORDS = new Set(['et', 'ou', 'si', 'pour', 'avec', 'dans', 'par', 'sur', 'sous', 'donc', 'alors', 'car', 'est', 'sont', 'soit', 'tel', 'telle']);

function consumeScriptSuffix(line: string, start: number): number {
  let pos = start;
  while (pos < line.length) {
    if (line[pos] === '^' || line[pos] === '_') {
      const next = pos + 1;
      if (next >= line.length) break;
      if (line[next] === '{') {
        const end = consumeBalanced(line, next, '{', '}');
        if (end > next + 1) {
          pos = end;
          continue;
        }
        break;
      }
      if (line[next] === '(') {
        const end = consumeBalanced(line, next, '(', ')');
        if (end > next + 1) {
          pos = end;
          continue;
        }
        break;
      }
      // U_n+1 (sans espace) -> consommer le +1 / -1 rattaché
      if (line[pos] === '_' && line.slice(next).match(/^n[+-](?:\d+|[ijkmpq])(?![a-zA-Z0-9])/)) {
        const seqMatch = line.slice(next).match(/^n[+-](?:\d+|[ijkmpq])/)!;
        pos = next + seqMatch[0].length;
        continue;
      }
      const simpleMatch = line.slice(next).match(/^(?:[+-][a-zA-Z0-9]+|[a-zA-Z0-9]+)/);
      if (simpleMatch) {
        pos = next + simpleMatch[0].length;
        continue;
      }
      break;
    }
    const uniMatch = line.slice(pos).match(UNICODE_SCRIPT_CHARS_RE);
    if (uniMatch) {
      pos += uniMatch[0].length;
      continue;
    }
    break;
  }
  return pos;
}

function matchUndelimitedInlineMathStart(line: string, cursor: number, prevText: string): number | null {
  if (cursor > 0 && !/[\s,;:'"’([{\-–—+*=<>≤≥≠≈×÷·/]/.test(line[cursor - 1])) {
    return null;
  }

  const rest = line.slice(cursor);

  // A) Parenthèse suivie d'un exposant/indice : (a+b)^2, (x+1)^{n+1}, (x+1)²
  if (rest.startsWith('(')) {
    const closeParen = consumeBalanced(line, cursor, '(', ')');
    if (closeParen > cursor + 2 && closeParen < line.length) {
      const afterParen = consumeScriptSuffix(line, closeParen);
      if (afterParen > closeParen) {
        return afterParen;
      }
      // Parenthèse contenant une suite explicite : (Un), (un), (Vn), (Sn), (Wn), (U_n), (U0)
      const innerParen = line.slice(cursor + 1, closeParen - 1).trim();
      if (
        /^(?:[UVWSuvws]n|[UVWSuvws]_[a-zA-Z0-9{}()+\-]+|[UVuv]\d+)$/.test(innerParen) &&
        !(innerParen === 'un' && /[a-zà-ÿ]{2,}\s*$/i.test(prevText))
      ) {
        return closeParen;
      }
    }
    return null;
  }

  // B) Terme avec ^, _ ou exposant/indice Unicode : x^2, mc^2, 10^-3, e^{-x}, x², U_n, U_{n+1}, U₀, uₙ
  const baseMatch = rest.match(/^([a-zA-Z0-9α-ωΑ-Ω]+)/);
  if (baseMatch) {
    const base = baseMatch[1];
    const afterBase = cursor + base.length;
    if (afterBase < line.length) {
      const nextCh = line[afterBase];
      const isUnicodeScript = UNICODE_SCRIPT_CHARS_RE.test(line.slice(afterBase));
      const isCaret = nextCh === '^';
      const isUnderscore =
        nextCh === '_' &&
        // Éviter le snake_case prose (ex: mon_fichier) : autoriser variable 1 lettre ou lettre grecque
        /^(?:\d*[a-zA-Zα-ωΑ-Ω])$/.test(base);
      const isValidCaretBase =
        isCaret &&
        (/^(?:\d+|[a-zA-Zα-ωΑ-Ω]{1,2}|sin|cos|tan|cot|sec|csc|ln|log|exp|lim)$/.test(base) ||
          /^\d+[a-zA-Z]$/.test(base));
      const isValidUnicodeBase =
        isUnicodeScript &&
        (/^(?:\d+|[a-zA-Zα-ωΑ-Ω]{1,2}|cm|mm|dm|km|hm|dam)$/.test(base) || /^\d+[a-zA-Z]$/.test(base));

      if (isValidCaretBase || isUnderscore || isValidUnicodeBase) {
        const afterScript = consumeScriptSuffix(line, afterBase);
        if (afterScript > afterBase) {
          return afterScript;
        }
      }
    }
  }

  // C) Notations de suites sans underscore : Un+1, un-1, U0, U1, V0, Un (en contexte mathématique)
  const seqPlusMatch = rest.match(/^(\d*\s*[UVWSuvws]n[+-](?:\d+|[ijkmpq]))(?![a-zA-Z0-9À-ÿ])/);
  if (seqPlusMatch) {
    return cursor + seqPlusMatch[1].length;
  }

  const seqNumStrongMatch = rest.match(/^(\d*\s*[UVuv]\d+)(?![a-zA-Z0-9À-ÿ])/);
  if (seqNumStrongMatch) {
    return cursor + seqNumStrongMatch[1].length;
  }

  const seqNumContextMatch = rest.match(/^(\d*\s*[WSws]\d+)(?![a-zA-Z0-9À-ÿ])/);
  if (seqNumContextMatch) {
    const endPos = cursor + seqNumContextMatch[1].length;
    const after = line.slice(endPos);
    const hasMathCtx =
      /^\s*(?:[=+\-*/<>≤≥≠≈→∈^]|[,;]\s*[UVWSuvws](?:n|\d+))/.test(after) ||
      /(?:[=+\-*/<>≤≥≠≈→∈^]\s*|suite\s+|terme\s+|termes\s+|somme\s+)$/i.test(prevText);
    if (hasMathCtx) return endPos;
  }

  const seqBareMatch = rest.match(/^(\d*\s*[UVWSuvws]n)(?![a-zA-Z0-9À-ÿ])/);
  if (seqBareMatch) {
    const endPos = cursor + seqBareMatch[1].length;
    const token = seqBareMatch[1].trim();
    const after = line.slice(endPos);
    const hasCoeff = /^\d/.test(token);
    const hasOpBefore = /(?:[=+\-*×·/÷<>≤≥≠≈→∈]\s*|\d\s*)$/.test(prevText);
    const hasOpAfter = /^\s*(?:[=+\-*×·/÷<>≤≥≠≈→∈^]|[,;]\s*[UVWSuvws](?:n|\d+))/.test(after);
    const hasSeqKeywordBefore =
      /\b(?:suite|suites|terme|termes|limite\s+de|convergence\s+de|expression\s+de|variations?\s+de|sens\s+de\s+variation\s+de)\s+(?:de\s+|la\s+|du\s+|des\s+)?$/i.test(
        prevText
      );
    const hasSeqKeywordAfter =
      /^[A-Z]/.test(token) &&
      /^\s+(?:est\s+une\s+suite|définie\s+par|vérifie|tend\s+vers|converge|diverge)\b/i.test(after);
    if (hasCoeff || hasOpBefore || hasOpAfter || hasSeqKeywordBefore || hasSeqKeywordAfter) {
      return endPos;
    }
  }

  return null;
}

function consumeUndelimitedMathForward(line: string, startPos: number): number {
  let pos = startPos;
  while (pos < line.length) {
    const rest = line.slice(pos);
    const opMatch = rest.match(/^\s*(?:[=+\-*×·/÷<>≤≥≠≈≡→∈]|\\[a-zA-Z]+)\s*/);
    if (!opMatch || opMatch[0].trim().length === 0) break;

    const afterOpPos = pos + opMatch[0].length;
    const afterOp = line.slice(afterOpPos);
    if (!afterOp) break;

    // Ne jamais absorber un mot de prose française après un opérateur (ex: "x^2 - pour ...")
    const wordCheck = afterOp.match(/^([A-Za-zÀ-ÖØ-öø-ÿ]{2,})/);
    if (wordCheck) {
      const w = wordCheck[1];
      const isAllowedMathToken =
        /^[UVWSuvws]n$/.test(w) ||
        ((ALLOWED_MATH_WORDS.has(w) || ALLOWED_MATH_WORDS.has(w.toLowerCase())) && !STOP_PROSE_WORDS.has(w.toLowerCase())) ||
        /^[a-z]{2,3}$/.test(w);
      if (!isAllowedMathToken) break;
    }

    // Commande LaTeX après opérateur (ex: + \frac{1}{2})
    if (afterOp.startsWith('\\')) {
      const nextCmd = afterOp.match(/^\\([a-zA-Z]+)/);
      if (nextCmd && LATEX_MATH_CMD_RE.test(`\\${nextCmd[1]}`)) {
        pos = consumeInlineMathForward(line, afterOpPos + nextCmd[0].length);
        continue;
      }
    }

    // Groupe parenthésé / accoladé éventuellement suivi d'un script
    if (afterOp.startsWith('(') || afterOp.startsWith('{')) {
      const closeChar = afterOp[0] === '(' ? ')' : '}';
      const endGrp = consumeBalanced(line, afterOpPos, afterOp[0], closeChar);
      if (endGrp > afterOpPos + 1) {
        pos = consumeScriptSuffix(line, endGrp);
        continue;
      }
    }

    // Atome mathématique : suite (Un+1, U0, Un), terme avec exposant/indice, nombre ou variable
    const termMatch = afterOp.match(
      /^(?:\d*\s*[UVWSuvws]n[+-](?:\d+|[ijkmpq])(?![a-zA-Z0-9])|\d*\s*[UVWSuvws]\d+(?![a-zA-Z0-9])|\d*\s*[UVWSuvws]n(?![a-zA-Z0-9])|[+-]?(?:\d+(?:[.,]\d+)?[a-zA-Zα-ωΑ-Ω]*|[a-zA-Zα-ωΑ-Ω]{1,3}|∞))/
    );
    if (termMatch) {
      let nextPos = afterOpPos + termMatch[0].length;
      nextPos = consumeScriptSuffix(line, nextPos);
      pos = nextPos;
      continue;
    }

    break;
  }
  return pos;
}

function tryPullMathLhsFromSegments(segments: MathSegment[]): string {
  if (segments.length === 0 || segments[segments.length - 1].type !== 'text') return '';
  const prevText = segments[segments.length - 1].text;
  const lhsMatch = prevText.match(
    /((?:^|[\s(])(?:[a-zA-Zα-ωΑ-Ω](?:_[a-zA-Z0-9{}]+|\([a-zA-Z0-9,\s]+\))?|[UVWSuvws]n|[UVWSuvws]\d+)\s*(?:=|≤|≥|≠|≈|→|<|>)\s*)$/
  );
  if (!lhsMatch) return '';
  const keepLen =
    prevText.length -
    lhsMatch[1].length +
    (lhsMatch[1].startsWith(' ') || lhsMatch[1].startsWith('(') ? 1 : 0);
  const lhsPart = prevText.slice(keepLen);
  segments[segments.length - 1].text = prevText.slice(0, keepLen);
  if (!segments[segments.length - 1].text) segments.pop();
  return lhsPart;
}

function extractInlineLatexSpans(line: string): MathSegment[] {
  const segments: MathSegment[] = [];
  let cursor = 0;

  while (cursor < line.length) {
    // 1) Explicit \( ... \)
    if (line.startsWith('\\(', cursor)) {
      const endIdx = line.indexOf('\\)', cursor + 2);
      if (endIdx !== -1) {
        const inner = line.slice(cursor + 2, endIdx).trim();
        if (inner) {
          const raw = line.slice(cursor, endIdx + 2);
          segments.push({
            type: 'math',
            text: raw,
            raw,
            latex: normalizeMathToLatex(inner),
            displayMode: false,
          });
          cursor = endIdx + 2;
          continue;
        }
      }
    }

    // 2) Explicit $ ... $ (not $$)
    if (line[cursor] === '$' && line[cursor + 1] !== '$' && (cursor === 0 || line[cursor - 1] !== '\\')) {
      const nextChar = line[cursor + 1];
      if (nextChar && nextChar !== ' ') {
        let closeIdx = cursor + 1;
        while (closeIdx < line.length) {
          if (line[closeIdx] === '$' && line[closeIdx - 1] !== '\\' && line[closeIdx + 1] !== '$') {
            break;
          }
          closeIdx += 1;
        }
        if (closeIdx < line.length && line[closeIdx - 1] !== ' ') {
          const inner = line.slice(cursor + 1, closeIdx);
          // Guard against currency ranges like "$10 et $20"
          const isLikelyCurrency =
            /^\d/.test(inner) &&
            /\s+[a-zA-ZÀ-ÿ]{2,}\s+/.test(inner) &&
            !/[=^_\\{}\[\]<>±×÷√]/.test(inner);
          if (!isLikelyCurrency && inner.trim().length > 0) {
            const raw = line.slice(cursor, closeIdx + 1);
            segments.push({
              type: 'math',
              text: raw,
              raw,
              latex: normalizeMathToLatex(inner),
              displayMode: false,
            });
            cursor = closeIdx + 1;
            continue;
          }
        }
      }
    }

    // 3) Undelimited inline LaTeX command e.g. \frac{a}{b}, \sqrt{x}, \sum_{i=1}^n i
    if (line[cursor] === '\\') {
      const rest = line.slice(cursor);
      const cmdMatch = rest.match(/^\\([a-zA-Z]+)/);
      if (cmdMatch && LATEX_MATH_CMD_RE.test(`\\${cmdMatch[1]}`)) {
        let end = cursor + cmdMatch[0].length;
        const lhsPart = tryPullMathLhsFromSegments(segments);
        end = consumeInlineMathForward(line, end);
        const rawBody = line.slice(cursor, end).trimEnd();
        const trailingSpaces = line.slice(cursor + rawBody.length, end);
        const raw = lhsPart + rawBody;
        if (raw) {
          segments.push({
            type: 'math',
            text: raw,
            raw,
            latex: normalizeMathToLatex(raw),
            displayMode: false,
          });
        }
        if (trailingSpaces) {
          pushTextSegment(segments, trailingSpaces);
        }
        cursor = end;
        continue;
      }
    }

    // 4) Puissances, exposants, indices et notations de suites non délimités (x^2, x^{n+1}, 10^-3, x², U_n, Un+1, U0, (Un))
    const prevContext = segments.length > 0 && segments[segments.length - 1].type === 'text' ? segments[segments.length - 1].text : '';
    const atomEnd = matchUndelimitedInlineMathStart(line, cursor, prevContext);
    if (atomEnd !== null && atomEnd > cursor) {
      const lhsPart = tryPullMathLhsFromSegments(segments);
      const exprEnd = consumeUndelimitedMathForward(line, atomEnd);
      const rawBody = line.slice(cursor, exprEnd).trimEnd();
      const trailingSpaces = line.slice(cursor + rawBody.length, exprEnd);
      const raw = lhsPart + rawBody;
      if (raw) {
        segments.push({
          type: 'math',
          text: raw,
          raw,
          latex: normalizeMathToLatex(raw, {
            convertGroupedSlash: /\([^()]+\)\s*\/\s*\([^()]+\)/.test(raw),
          }),
          displayMode: false,
        });
      }
      if (trailingSpaces) {
        pushTextSegment(segments, trailingSpaces);
      }
      cursor = exprEnd;
      continue;
    }

    pushTextSegment(segments, line[cursor]);
    cursor += 1;
  }

  return segments;
}

function consumeInlineMathForward(line: string, startAfterCmd: number): number {
  let pos = startAfterCmd;
  while (pos < line.length) {
    // Consume braced/bracketed args and sub/superscripts
    while (pos < line.length && (line[pos] === '{' || line[pos] === '[' || line[pos] === '^' || line[pos] === '_')) {
      if (line[pos] === '{') {
        pos = consumeBalanced(line, pos, '{', '}');
      } else if (line[pos] === '[') {
        pos = consumeBalanced(line, pos, '[', ']');
      } else {
        pos += 1;
        if (line[pos] === '{') pos = consumeBalanced(line, pos, '{', '}');
        else if (line[pos] === '(') pos = consumeBalanced(line, pos, '(', ')');
        else if (pos < line.length) pos += 1;
      }
    }

    // Peek ahead: continue if followed by another LaTeX command or math operator + short math term
    const rest = line.slice(pos);
    const contOpMatch = rest.match(/^\s*(?:[+\-*/=<>]|\\[a-zA-Z]+)\s*/);
    if (contOpMatch) {
      const afterOpPos = pos + contOpMatch[0].length;
      const afterOp = line.slice(afterOpPos);
      // Stop if after operator is a French prose word (>= 3 letters not in math list)
      const proseCheck = afterOp.match(/^([A-Za-zÀ-ÖØ-öø-ÿ]{3,})/);
      if (
        proseCheck &&
        (!(ALLOWED_MATH_WORDS.has(proseCheck[1]) || ALLOWED_MATH_WORDS.has(proseCheck[1].toLowerCase())) ||
          STOP_PROSE_WORDS.has(proseCheck[1].toLowerCase()))
      ) {
        break;
      }
      if (afterOp.startsWith('\\')) {
        const nextCmd = afterOp.match(/^\\([a-zA-Z]+)/);
        if (nextCmd && LATEX_MATH_CMD_RE.test(`\\${nextCmd[1]}`)) {
          pos = afterOpPos + nextCmd[0].length;
          continue;
        }
      }
      const termMatch = afterOp.match(/^(?:\([^)]+\)|\{[^}]+\}|[a-zA-Z0-9]+(?:\^\{[^}]+\}|\^[a-zA-Z0-9]|_\{[^}]+\}|_[a-zA-Z0-9])?)/);
      if (termMatch && contOpMatch[0].trim().length > 0) {
        pos = afterOpPos + termMatch[0].length;
        continue;
      }
    }
    break;
  }
  return pos;
}

function pushTextSegment(segments: MathSegment[], txt: string) {
  if (!txt) return;
  const last = segments[segments.length - 1];
  if (last && last.type === 'text') {
    last.text += txt;
  } else {
    segments.push({ type: 'text', text: txt });
  }
}

export function splitTextIntoMathSegments(text: string): MathSegment[] {
  if (!text) return [];
  const out: MathSegment[] = [];

  // 1) Extract explicit multi-line / display delimiters first: $$...$$, \[...\], \begin{equation|align|...}...\end{...}
  const blockMathRe =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\begin\{(equation\*?|align\*?|aligned|gather\*?|gathered|cases|pmatrix|bmatrix|vmatrix|matrix|split|array)\}[\s\S]+?\\end\{\1\})/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;

  const processNonBlockText = (chunk: string) => {
    if (!chunk) return;
    const lines = chunk.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const standalone = parseStandaloneEquationLine(line);
      if (standalone) {
        out.push({
          type: 'math',
          text: line,
          raw: line,
          latex: standalone.latex,
          displayMode: true,
        });
      } else {
        const inlineSegs = extractInlineLatexSpans(line);
        for (const s of inlineSegs) {
          if (s.type === 'text') pushTextSegment(out, s.text);
          else out.push(s);
        }
      }
      if (i < lines.length - 1) {
        pushTextSegment(out, '\n');
      }
    }
  };

  while ((match = blockMathRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      processNonBlockText(text.slice(lastIdx, match.index));
    }
    const raw = match[0];
    let inner = raw;
    if (raw.startsWith('$$') && raw.endsWith('$$')) {
      inner = raw.slice(2, -2).trim();
    } else if (raw.startsWith('\\[') && raw.endsWith('\\]')) {
      inner = raw.slice(2, -2).trim();
    }
    const isStandaloneDisplay = looksLikeStandaloneMathEquation(raw);
    if (!isStandaloneDisplay) {
      const splitProse = splitProsePrefixFromMath(inner);
      if (splitProse) {
        pushTextSegment(out, splitProse.prefix);
        const inlineRaw = `$${splitProse.math}$`;
        out.push({
          type: 'math',
          text: inlineRaw,
          raw: inlineRaw,
          latex: normalizeMathToLatex(splitProse.math, {
            convertGroupedSlash: /\([^()]+\)\s*\/\s*\([^()]+\)/.test(splitProse.math) || /[√±²³]/.test(splitProse.math),
          }),
          displayMode: false,
        });
      } else {
        out.push({
          type: 'math',
          text: raw,
          raw,
          latex: normalizeMathToLatex(inner, {
            convertGroupedSlash: /\([^()]+\)\s*\/\s*\([^()]+\)/.test(inner) || /[√±²³]/.test(inner),
          }),
          displayMode: false,
        });
      }
    } else {
      out.push({
        type: 'math',
        text: raw,
        raw,
        latex: normalizeMathToLatex(inner, {
          convertGroupedSlash: /\([^()]+\)\s*\/\s*\([^()]+\)/.test(inner) || /[√±²³]/.test(inner),
        }),
        displayMode: true,
      });
    }
    lastIdx = match.index + raw.length;
  }

  if (lastIdx < text.length) {
    processNonBlockText(text.slice(lastIdx));
  }

  return out;
}

export function containsMathExpression(text: string): boolean {
  if (!text) return false;
  // Fast path bailout for ordinary prose
  if (
    !text.includes('$') &&
    !text.includes('\\') &&
    !/[=±×÷≤≥≠≈≡∞√∫∑∏⇒⇔→⁰¹²³⁴⁵⁶⁷⁸⁹ⁿⁱ₀₁₂₃₄₅₆₇₈₉^_]/.test(text) &&
    !/\([^()]+\)\s*\/\s*\([^()]+\)/.test(text) &&
    !/\([UVWSuvws](?:n|\d+)\)|[UVWSuvws](?:\d+|n[+-](?:\d+|[ijkmpq]))|(?:suite|suites|terme|termes|limite|convergence)\s+(?:de\s+|la\s+|du\s+|des\s+)?[UVWSuvws]n\b/i.test(
      text
    )
  ) {
    return false;
  }
  const segs = splitTextIntoMathSegments(text);
  return segs.some((s) => s.type === 'math');
}

export function renderKatexHtml(latex: string, displayMode = false): string {
  try {
    return katex.renderToString(latex || ' ', {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return latex;
  }
}

function estimateRenderedMathCharCount(latex: string): number {
  const cleaned = (latex || '')
    .replace(/\\(?:left|right|displaystyle|textstyle)\b/g, '')
    .replace(/\\(?:frac|dfrac|tfrac|cfrac)\b/g, '')
    .replace(/\\[a-zA-Z]+/g, 'xx')
    .replace(/[{}]/g, '');
  return cleaned.length;
}

export function estimateEquationHeightMm(
  latex: string,
  availableWidthMm = 140,
  fontSizePt = 11
): number {
  const s = latex || '';
  const lineBreaks = (s.match(/\\\\/g) ?? []).length;
  if (/\\begin\{(?:cases|pmatrix|bmatrix|vmatrix|Vmatrix|matrix|array|aligned|align\*?|gather\*?)\}/.test(s) || lineBreaks > 0) {
    return Math.min(64, 18 + Math.max(1, lineBreaks) * 7.5);
  }
  const hasFrac = /\\(?:frac|dfrac|cfrac)\b/.test(s);
  const hasBigOp = /\\(?:sum|int|iint|iiint|oint|prod|lim|limsup|liminf|binom)\b/.test(s);
  let baseHeight = 15.5;
  if (hasFrac && (hasBigOp || /\\frac\{[^}]*\\frac/.test(s))) {
    baseHeight = 25;
  } else if (hasFrac || hasBigOp) {
    baseHeight = 20.5;
  }

  // Compter le retour à la ligne horizontal des longues formules
  const charMm = Math.max(1.6, fontSizePt * 0.21);
  const charsPerLine = Math.max(18, Math.floor(Math.max(40, availableWidthMm - 8) / charMm));
  const estChars = estimateRenderedMathCharCount(s);
  const wrappedLines = Math.max(1, Math.ceil(estChars / charsPerLine));
  if (wrappedLines > 1) {
    baseHeight += (wrappedLines - 1) * (hasFrac || hasBigOp ? 9.5 : 7.5);
  }
  return baseHeight;
}

export function estimateMathTextExtraHeightMm(
  text: string,
  effectiveWidthMm: number,
  fontSizePt: number,
  lineHeightMm: number
): number {
  if (!containsMathExpression(text)) return 0;
  const segs = splitTextIntoMathSegments(text);
  let extraMm = 0;
  for (const seg of segs) {
    if (seg.type !== 'math') continue;
    const ltx = seg.latex ?? seg.text;
    if (seg.displayMode) {
      const eqH = estimateEquationHeightMm(ltx, effectiveWidthMm, fontSizePt);
      extraMm += Math.max(0, eqH - lineHeightMm) + 3;
    } else if (/\\(?:frac|dfrac|cfrac|sum|int|prod|binom)\b/.test(ltx)) {
      extraMm += Math.max(4.0, fontSizePt * 0.36);
    } else if (/\\sqrt|\^\{/.test(ltx)) {
      extraMm += 1.6;
    }
  }
  return extraMm;
}

// --- MathML / KaTeX / MathJax DOM extraction for clean HTML paste ---

function mathMlNodeToLatex(node: Node): string {
  if (node.nodeType === 3) {
    return (node.textContent ?? '').trim();
  }
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const tag = el.tagName.toLowerCase().replace(/^m:/, '');
  const kids = Array.from(el.childNodes).filter(
    (c) => c.nodeType === 1 || (c.nodeType === 3 && Boolean(c.textContent?.trim()))
  );
  const childLatex = (idx: number) => (kids[idx] ? mathMlNodeToLatex(kids[idx]) : '');
  const allChildren = () => kids.map(mathMlNodeToLatex).join(' ');

  switch (tag) {
    case 'math':
    case 'mrow':
    case 'mstyle':
    case 'mpadded':
    case 'mphantom':
      return allChildren();
    case 'mi':
    case 'mn':
    case 'mtext':
      return (el.textContent ?? '').trim();
    case 'mo': {
      const op = (el.textContent ?? '').trim();
      return normalizeMathToLatex(op);
    }
    case 'mfrac':
      return `\\frac{${childLatex(0)}}{${childLatex(1)}}`;
    case 'msqrt':
      return `\\sqrt{${allChildren()}}`;
    case 'mroot':
      return `\\sqrt[${childLatex(1)}]{${childLatex(0)}}`;
    case 'msup':
      return `{${childLatex(0)}}^{${childLatex(1)}}`;
    case 'msub':
      return `{${childLatex(0)}}_{${childLatex(1)}}`;
    case 'msubsup':
      return `{${childLatex(0)}}_{${childLatex(1)}}^{${childLatex(2)}}`;
    case 'mover':
      return `\\overset{${childLatex(1)}}{${childLatex(0)}}`;
    case 'munder':
      return `\\underset{${childLatex(1)}}{${childLatex(0)}}`;
    case 'munderover':
      return `{${childLatex(0)}}_{${childLatex(1)}}^{${childLatex(2)}}`;
    case 'mfenced': {
      const open = el.getAttribute('open') ?? '(';
      const close = el.getAttribute('close') ?? ')';
      const sep = el.getAttribute('separators') ?? ',';
      const inner = kids.map(mathMlNodeToLatex).join(sep ? `${sep} ` : ' ');
      return `\\left${open} ${inner} \\right${close}`;
    }
    case 'mtable': {
      const rows = kids.map(mathMlNodeToLatex).join(' \\\\ ');
      return `\\begin{matrix} ${rows} \\end{matrix}`;
    }
    case 'mtr':
      return kids.map(mathMlNodeToLatex).join(' & ');
    case 'mtd':
      return allChildren();
    case 'mspace':
      return '\\,';
    case 'annotation':
    case 'annotation-xml':
      return '';
    default:
      return allChildren();
  }
}

export function extractMathFromDomElement(el: Element): { latex: string; displayMode: boolean } | null {
  const tag = el.tagName.toLowerCase();

  // Already a BookStudio math atom
  if (el.hasAttribute('data-bs-math')) {
    const raw = (el.getAttribute('data-bs-math') ?? '').trim();
    if (!raw) return null;
    const isDisplay = el.getAttribute('data-bs-math-display') === '1' || raw.startsWith('$$') || raw.startsWith('\\[');
    const { inner } = stripMathDelimiters(raw);
    return { latex: inner, displayMode: isDisplay };
  }

  // Generic data-latex / data-tex / data-math attributes (Notion, Confluence, Wikipedia, etc.)
  const attrLatex =
    el.getAttribute('data-latex') ||
    el.getAttribute('data-tex') ||
    el.getAttribute('data-math') ||
    el.getAttribute('data-formula');
  if (attrLatex && attrLatex.trim()) {
    const isDisplay =
      el.classList.contains('katex-display') ||
      el.getAttribute('display') === 'block' ||
      el.getAttribute('data-display') === 'true' ||
      tag === 'div';
    return { latex: attrLatex.trim(), displayMode: isDisplay };
  }

  // MathJax <script type="math/tex">
  if (tag === 'script' && (el.getAttribute('type') ?? '').toLowerCase().startsWith('math/tex')) {
    const raw = (el.textContent ?? '').trim();
    if (!raw) return null;
    const isDisplay = (el.getAttribute('type') ?? '').toLowerCase().includes('mode=display');
    return { latex: raw, displayMode: isDisplay };
  }

  // KaTeX DOM (.katex-display or .katex)
  if (el.classList.contains('katex-display') || el.classList.contains('katex')) {
    const ann =
      el.querySelector('annotation[encoding="application/x-tex"]') ??
      el.querySelector('annotation');
    const tex = ann?.textContent?.trim();
    if (tex) {
      return {
        latex: tex,
        displayMode: el.classList.contains('katex-display') || Boolean(el.closest('.katex-display')),
      };
    }
    const mathEl = el.querySelector('math');
    if (mathEl) {
      const converted = mathMlNodeToLatex(mathEl).trim();
      if (converted) {
        return { latex: converted, displayMode: el.classList.contains('katex-display') };
      }
    }
  }

  // MathJax v3 container
  if (tag === 'mjx-container') {
    const ann = el.querySelector('annotation[encoding="application/x-tex"]') ?? el.querySelector('annotation');
    if (ann?.textContent?.trim()) {
      return { latex: ann.textContent.trim(), displayMode: el.getAttribute('display') === 'true' };
    }
    const mathEl = el.querySelector('math');
    if (mathEl) {
      const converted = mathMlNodeToLatex(mathEl).trim();
      if (converted) {
        return { latex: converted, displayMode: el.getAttribute('display') === 'true' };
      }
    }
  }

  // Native MathML <math>
  if (tag === 'math') {
    const ann = el.querySelector('annotation[encoding="application/x-tex"]') ?? el.querySelector('annotation');
    const alt = el.getAttribute('alttext');
    const tex = (ann?.textContent || alt || mathMlNodeToLatex(el)).trim();
    if (tex) {
      return { latex: tex, displayMode: el.getAttribute('display') === 'block' };
    }
  }

  return null;
}
