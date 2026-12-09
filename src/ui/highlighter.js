import { KEYWORD_SUGGESTIONS, STDLIB_SIGNATURES } from '../core/grammar.js';

const PRIMARY_KEYWORDS = new Set([
  'remember', 'store', 'save', 'keep', 'set', 'change', 'make', 'let',
  'add', 'increase', 'increment', 'subtract', 'take', 'decrease', 'reduce',
  'multiply', 'divide', 'append', 'push', 'remove', 'delete',
  'say', 'print', 'display', 'show', 'write', 'ask',
  'draw', 'clear', 'move', 'rotate', 'scale', 'reset', 'restore', 'no', 'wait',
  'as', 'to', 'be', 'by', 'from', 'with', 'of', 'at', 'in', 'plus', 'minus',
  'times', 'multiplied', 'divided', 'over', 'modulo', 'mod', 'power', 'raised',
  'and', 'or', 'not', 'is', 'equals', 'equal', 'greater', 'less', 'more',
  'bigger', 'smaller', 'least', 'most', 'than', 'contains', 'true', 'false',
  'yes', 'no', 'nothing', 'null', 'empty', 'the', 'a', 'an', 'item', 'length', 'size',
  'first', 'last', 'canvas', 'background', 'fill', 'stroke', 'outline', 'colour', 'color',
  'width', 'height', 'radius', 'circle', 'rectangle', 'rect', 'square', 'line', 'polygon', 'text'
]);

const CONTROL_KEYWORDS = new Set([
  'if', 'otherwise', 'else', 'end', 'then',
  'repeat', 'while', 'until', 'for', 'each', 'every', 'count', 'break', 'stop', 'continue', 'skip',
  'define', 'function', 'return', 'give', 'back', 'call', 'run', 'when', 'on', 'frame', 'key', 'clicked'
]);

const BUILTINS = new Set(STDLIB_SIGNATURES.map(s => s.split('(')[0]));

export function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function highlightVelvetSource(source, { errorLine = null, debugLine = null } = {}) {
  const lines = String(source).split(/\r?\n/);
  return lines.map((line, idx) => {
    const lineNum = idx + 1;
    const classes = ['code-line-bg'];
    if (errorLine === lineNum) classes.push('err-line');
    if (debugLine === lineNum) classes.push('debug-line');
    const highlighted = highlightLine(line);
    return `<span class="${classes.join(' ')}">${highlighted || ' '}</span>`;
  }).join('\n');
}

function highlightLine(line) {
  let out = '';
  let i = 0;
  const len = line.length;

  while (i < len) {
    const ch = line[i];

    // Comment
    if (ch === '#') {
      out += `<span class="tok-comment">${escapeHTML(line.slice(i))}</span>`;
      break;
    }

    // String
    if (ch === '"' || ch === "'" || ch === '“' || ch === '‘') {
      const close = ch === '“' ? '”' : ch === '‘' ? '’' : ch;
      let j = i + 1;
      while (j < len) {
        if (line[j] === '\\' && j + 1 < len) {
          j += 2;
          continue;
        }
        if (line[j] === close || (ch === '“' && line[j] === '"') || (ch === '‘' && line[j] === "'")) {
          j++;
          break;
        }
        j++;
      }
      out += `<span class="tok-string">${escapeHTML(line.slice(i, j))}</span>`;
      i = j;
      continue;
    }

    // Number
    if (ch >= '0' && ch <= '9') {
      let j = i;
      while (j < len && ((line[j] >= '0' && line[j] <= '9') || line[j] === '.')) j++;
      out += `<span class="tok-number">${escapeHTML(line.slice(i, j))}</span>`;
      i = j;
      continue;
    }

    // Word
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      let j = i;
      while (j < len && ((line[j] >= 'a' && line[j] <= 'z') || (line[j] >= 'A' && line[j] <= 'Z') || (line[j] >= '0' && line[j] <= '9') || line[j] === '_')) {
        j++;
      }
      const word = line.slice(i, j);
      const lower = word.toLowerCase();
      if (CONTROL_KEYWORDS.has(lower)) {
        out += `<span class="tok-control">${escapeHTML(word)}</span>`;
      } else if (BUILTINS.has(lower)) {
        out += `<span class="tok-builtin">${escapeHTML(word)}</span>`;
      } else if (PRIMARY_KEYWORDS.has(lower)) {
        out += `<span class="tok-keyword">${escapeHTML(word)}</span>`;
      } else {
        out += escapeHTML(word);
      }
      i = j;
      continue;
    }

    // Operators
    if ('+-*/%^=<>![](),'.includes(ch)) {
      out += `<span class="tok-op">${escapeHTML(ch)}</span>`;
      i++;
      continue;
    }

    out += escapeHTML(ch);
    i++;
  }

  return out;
}

export function getAutocompleteMatches(prefix) {
  const q = String(prefix || '').trim().toLowerCase();
  if (!q || q.length < 2) return [];
  const all = [
    ...KEYWORD_SUGGESTIONS,
    ...STDLIB_SIGNATURES.map(sig => ({
      label: sig,
      insertText: sig,
      category: 'Library',
      detail: 'Built-in function'
    }))
  ];
  return all
    .filter(item => item.label.toLowerCase().includes(q) || item.insertText.toLowerCase().startsWith(q))
    .slice(0, 7);
}
