import type {
  BibliographySuggestion,
  EditorialBlock,
  GlossarySuggestion,
} from '../../../src/features/ai-book-creator/types/index.ts';
import { EditorialBlockSchema } from '../schemas.ts';

export function countWordsInEditorialBlocks(blocks: EditorialBlock[]): number {
  let words = 0;
  const countStr = (s?: string) => {
    if (!s) return 0;
    const trimmed = s.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  };

  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph':
      case 'heading':
        words += countStr(block.content);
        break;
      case 'quote':
        words += countStr(block.content) + countStr(block.attribution);
        break;
      case 'list':
        for (const item of block.items) words += countStr(item);
        break;
      case 'callout':
        words += countStr(block.title) + countStr(block.content);
        if (block.zones) {
          for (const z of block.zones) words += countStr(z.label) + countStr(z.content);
        }
        break;
      case 'table':
        words += countStr(block.caption);
        for (const h of block.headers) words += countStr(h);
        for (const row of block.rows) {
          for (const cell of row) words += countStr(cell);
        }
        break;
      case 'chart':
        words += countStr(block.title) + countStr(block.caption);
        break;
      case 'figure':
        words += countStr(block.title) + countStr(block.caption);
        for (const n of block.nodes) words += countStr(n.label) + countStr(n.detail);
        break;
      case 'equation':
        words += countStr(block.caption) + 3;
        break;
      default:
        break;
    }
  }
  return words;
}

export function sanitizeAndValidateBlocks(rawBlocks: unknown[]): EditorialBlock[] {
  const valid: EditorialBlock[] = [];
  for (const raw of rawBlocks) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = { ...(raw as Record<string, unknown>) };

    // Supprimer tout saut de page arbitraire émis par l'IA pour éviter les pages blanches/espaces inutiles
    if (obj.type === 'pageBreak') {
      continue;
    }

    // Supprimer les paragraphes/titres vides ou purement blancs
    if ((obj.type === 'paragraph' || obj.type === 'heading') && typeof obj.content === 'string') {
      const trimmed = obj.content.trim();
      if (!trimmed) continue;
      obj.content = trimmed;
    }

    // Normalisation sécurisée des graphiques si longueurs séries != labels
    if (obj.type === 'chart' && Array.isArray(obj.labels) && Array.isArray(obj.series)) {
      const labelLen = obj.labels.length;
      obj.series = obj.series
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => {
          const vals = Array.isArray(s.values) ? s.values.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0)) : [];
          while (vals.length < labelLen) vals.push(0);
          return {
            name: typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 80) : 'Série',
            values: vals.slice(0, labelLen),
            color: typeof s.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.color) ? s.color : undefined,
          };
        });
    }

    // Normalisation sécurisée des tableaux si nombre de colonnes variable
    if (obj.type === 'table' && Array.isArray(obj.headers) && Array.isArray(obj.rows)) {
      const colCount = Math.max(1, Math.min(8, obj.headers.length));
      obj.headers = obj.headers.slice(0, colCount).map((h) => String(h ?? '').slice(0, 160));
      obj.rows = obj.rows
        .filter((r): r is unknown[] => Array.isArray(r) && r.length > 0)
        .slice(0, 20)
        .map((r) => {
          const cells = r.slice(0, colCount).map((c) => String(c ?? '').slice(0, 400));
          while (cells.length < colCount) cells.push('—');
          return cells;
        });
    }

    const parsed = EditorialBlockSchema.safeParse(obj);
    if (parsed.success) {
      valid.push(parsed.data);
    }
  }
  return valid;
}

export function reviewChapterOutput(params: {
  blocks: EditorialBlock[];
  targetWords: number;
  factCheckNotes: string[];
  bibliography: BibliographySuggestion[];
  glossary: GlossarySuggestion[];
}) {
  const wordCount = countWordsInEditorialBlocks(params.blocks);
  const notes = [...params.factCheckNotes];

  if (wordCount < Math.round(params.targetWords * 0.55)) {
    notes.push(
      `Longueur inférieure à l'objectif (${wordCount} mots produits pour ${params.targetWords} attendus) — vous pouvez régénérer ou enrichir ce chapitre.`
    );
  }

  // Détection basique de répétition de paragraphes, suppression des sauts de page et titres consécutifs vides
  const seenParagraphs = new Set<string>();
  const deduped: EditorialBlock[] = [];
  for (const b of params.blocks) {
    if (b.type === 'pageBreak') {
      continue;
    }
    if (b.type === 'paragraph') {
      const trimmed = b.content.trim();
      if (!trimmed) continue;
      const sig = trimmed.slice(0, 140).toLowerCase();
      if (sig.length > 40 && seenParagraphs.has(sig)) {
        continue;
      }
      seenParagraphs.add(sig);
    }
    if (b.type === 'heading') {
      const trimmed = b.content.trim();
      if (!trimmed) continue;
      const prev = deduped[deduped.length - 1];
      if (
        prev &&
        prev.type === 'heading' &&
        prev.level === b.level &&
        prev.content.trim().toLowerCase() === trimmed.toLowerCase()
      ) {
        continue;
      }
    }
    deduped.push(b);
  }

  const cleanBib = params.bibliography
    .filter((b) => b && typeof b.title === 'string' && b.title.trim().length > 1)
    .slice(0, 12);
  const cleanGlossary = params.glossary
    .filter((g) => g && typeof g.term === 'string' && typeof g.definition === 'string' && g.term.trim() && g.definition.trim())
    .slice(0, 15);

  return {
    blocks: deduped,
    wordCount: countWordsInEditorialBlocks(deduped),
    factCheckNotes: Array.from(new Set(notes)).slice(0, 8),
    bibliography: cleanBib,
    glossary: cleanGlossary,
  };
}
