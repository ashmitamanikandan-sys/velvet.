/**
 * Deterministic source code formatter for Velvet (.vlt) programs.
 * Normalises indentation inside block constructs and trims trailing spaces.
 */

const BLOCK_OPENERS = /^(if|repeat|while|for|count|define|function|every|when|on|as\s+long\s+as)\b/i;
const BLOCK_MIDDLES = /^(otherwise|else)\b/i;
const BLOCK_CLOSERS = /^end\b/i;

export function formatVelvetCode(source, indentSize = 2) {
  const lines = source.split(/\r?\n/);
  const out = [];
  let depth = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === '') {
      // Collapse consecutive blank lines to at most one
      if (out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }
      continue;
    }

    const isComment = trimmed.startsWith('#');
    if (!isComment) {
      if (BLOCK_CLOSERS.test(trimmed)) {
        depth = Math.max(0, depth - 1);
      } else if (BLOCK_MIDDLES.test(trimmed)) {
        depth = Math.max(0, depth - 1);
      }
    }

    out.push(`${' '.repeat(depth * indentSize)}${trimmed}`);

    if (!isComment) {
      if (BLOCK_OPENERS.test(trimmed) || BLOCK_MIDDLES.test(trimmed)) {
        depth++;
      }
    }
  }

  while (out.length > 0 && out[out.length - 1] === '') {
    out.pop();
  }
  return out.join('\n');
}
