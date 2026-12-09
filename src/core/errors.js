/**
 * Velvet Educational Error System
 * Deterministic, source-aware, teacher-style diagnostics with no AI dependency.
 */

export class VelvetError extends Error {
  constructor({
    category = 'Language Error',
    line = 1,
    column = 1,
    endColumn = null,
    sourceLine = '',
    plainEnglish = 'Something needs your attention.',
    reason = '',
    suggestion = '',
    education = '',
    technical = '',
    fix = null
  }) {
    super(plainEnglish);
    this.name = 'VelvetError';
    this.category = category;
    this.line = line;
    this.column = column;
    this.endColumn = endColumn ?? column + 1;
    this.sourceLine = sourceLine;
    this.plainEnglish = plainEnglish;
    this.reason = reason;
    this.suggestion = suggestion;
    this.education = education;
    this.technical = technical;
    this.fix = fix; // { label: string, line: number, replacement: string }
  }

  toJSON() {
    return {
      name: this.name,
      category: this.category,
      line: this.line,
      column: this.column,
      endColumn: this.endColumn,
      sourceLine: this.sourceLine,
      plainEnglish: this.plainEnglish,
      reason: this.reason,
      suggestion: this.suggestion,
      education: this.education,
      technical: this.technical,
      fix: this.fix
    };
  }

  formatTerminal() {
    const parts = [
      `Something needs your attention. [${this.category}]`,
      `Line ${this.line}${this.column ? `, Column ${this.column}` : ''}: ${this.plainEnglish}`
    ];
    if (this.sourceLine) {
      parts.push(`  ${this.line} | ${this.sourceLine}`);
      const pad = ' '.repeat(String(this.line).length + 3 + Math.max(0, this.column - 1));
      const len = Math.max(1, (this.endColumn || this.column + 1) - this.column);
      parts.push(`${pad}${'^'.repeat(len)}`);
    }
    if (this.reason) parts.push(`\n${this.reason}`);
    if (this.suggestion) parts.push(`\nTry this:\n${this.suggestion}`);
    if (this.education) parts.push(`\nWhy this matters: ${this.education}`);
    return parts.join('\n');
  }
}

export function levenshtein(a, b) {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function findClosestMatch(target, candidates, maxDistance = 2) {
  let best = null;
  let bestDist = maxDistance + 1;
  for (const c of candidates) {
    const dist = levenshtein(target, c);
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return bestDist <= maxDistance ? best : null;
}

export function getLineText(source, lineNumber) {
  if (!source) return '';
  const lines = source.split(/\r?\n/);
  return lines[lineNumber - 1] ?? '';
}

export const Diagnostics = {
  undefinedVariable(name, line, column, source, knownNames = []) {
    const sourceLine = getLineText(source, line);
    const closest = findClosestMatch(name, knownNames, 2);
    const suggestion = closest
      ? `Did you mean "${closest}"? Or create "${name}" first:\nremember 0 as ${name}`
      : `Try creating it first:\nremember 0 as ${name}`;
    const fix = closest
      ? {
          label: `Replace "${name}" with "${closest}"`,
          line,
          replacement: sourceLine.replace(new RegExp(`\\b${escapeRegex(name)}\\b`), closest)
        }
      : {
          label: `Define "${name}" before this line`,
          line,
          replacement: `remember 0 as ${name}\n${sourceLine}`
        };
    return new VelvetError({
      category: 'Missing Name',
      line,
      column,
      endColumn: column + name.length,
      sourceLine,
      plainEnglish: `The variable "${name}" does not exist yet.`,
      reason: 'You are trying to use a name that Velvet has not been told to remember.',
      suggestion,
      education: 'A computer needs to know what a name represents before it can retrieve its value.',
      technical: `ReferenceError: "${name}" is not bound in the current or outer scope.`,
      fix
    });
  },

  undefinedFunction(name, line, column, source, knownFunctions = []) {
    const sourceLine = getLineText(source, line);
    const closest = findClosestMatch(name, knownFunctions, 2);
    return new VelvetError({
      category: 'Missing Function',
      line,
      column,
      endColumn: column + name.length,
      sourceLine,
      plainEnglish: `I do not know a function named "${name}".`,
      reason: 'Before calling a function, it needs to be defined or be part of Velvet\'s built-in library.',
      suggestion: closest
        ? `Did you mean "${closest}"?`
        : `Define it first with:\ndefine ${name}\n  # your steps here\nend`,
      education: 'Functions are reusable recipes. You must write the recipe before asking the computer to follow it.',
      technical: `Undefined function "${name}" at line ${line}.`,
      fix: closest
        ? {
            label: `Use "${closest}" instead`,
            line,
            replacement: sourceLine.replace(new RegExp(`\\b${escapeRegex(name)}\\b`), closest)
          }
        : null
    });
  },

  unclosedString(line, column, quoteChar, source) {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category: 'Missing Quotation Mark',
      line,
      column,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: 'This piece of text is missing a closing quotation mark.',
      reason: `You started text with ${quoteChar} on line ${line}, but Velvet reached the end of the line without finding the matching closing quote.`,
      suggestion: `Add a matching ${quoteChar} at the end of your text:\n${sourceLine}${quoteChar === '“' ? '”' : quoteChar}`,
      education: 'Quotation marks act like bookends that tell the computer where a piece of text begins and ends.',
      technical: `Unterminated string literal starting at ${line}:${column}.`,
      fix: {
        label: 'Add closing quotation mark',
        line,
        replacement: `${sourceLine}${quoteChar === '“' ? '”' : quoteChar}`
      }
    });
  },

  unclosedBlock(blockType, openLine, source) {
    const sourceLine = getLineText(source, openLine);
    return new VelvetError({
      category: 'Unclosed Block',
      line: openLine,
      column: 1,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: `This "${blockType}" block was opened on line ${openLine} but never closed with "end".`,
      reason: 'Every block like "if", "repeat", "while", "for each", "define", or "every frame" needs a matching "end" on its own line.',
      suggestion: 'Add "end" on a new line after the instructions inside this block.',
      education: 'Clear block endings help both humans and computers know which instructions belong inside a decision, loop, or function.',
      technical: `Expected closing "end" for ${blockType} opened at line ${openLine}.`
    });
  },

  unexpectedEnd(line, source) {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category: 'Unexpected "end"',
      line,
      column: 1,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: 'There is an extra "end" here that does not match any open block.',
      reason: 'Velvet found "end", but there is no open "if", loop, or "define" waiting to be closed.',
      suggestion: 'Remove this extra "end", or check if you accidentally removed the starting line of a block above.',
      education: 'Each "end" closes one block, just like closing parentheses match opening parentheses.',
      technical: `Unmatched "end" token at line ${line}.`
    });
  },

  unexpectedOtherwise(line, source) {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category: 'Misplaced "otherwise"',
      line,
      column: 1,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: '"otherwise" can only appear inside an "if" block.',
      reason: 'Velvet saw "otherwise" without an active "if" condition above it.',
      suggestion: 'Make sure there is an "if ... " line before "otherwise", and only one final "otherwise" per "if".',
      education: '"otherwise" handles the fallback path when the "if" condition is false.',
      technical: `Unexpected "otherwise" clause at line ${line}.`
    });
  },

  divisionByZero(line, column, source) {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category: 'Math Error',
      line,
      column,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: 'Cannot divide by zero.',
      reason: 'The number after "divided by", "/", or "modulo" evaluated to 0.',
      suggestion: 'Check your variable or divisor with an "if" check before dividing:\nif divisor is not 0\n  ...\nend',
      education: 'In mathematics and computing, dividing by zero has no defined value because zero fits into any number infinitely many times.',
      technical: `Division/modulo by zero at line ${line}:${column}.`
    });
  },

  listIndexError(index, length, line, column, source) {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category: 'List Position Error',
      line,
      column,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish:
        length === 0
          ? `Cannot get position ${index} because the list is empty.`
          : `Position ${index} is outside the list (this list has ${length} ${length === 1 ? 'item' : 'items'}, from 1 to ${length}).`,
      reason: 'Velvet lists start counting at position 1 for the first item.',
      suggestion:
        length === 0
          ? 'Add an item to the list before reading from it.'
          : `Use a whole number between 1 and ${length}.`,
      education: 'Checking list bounds prevents programs from reading memory that does not exist.',
      technical: `List index ${index} out of 1-based bounds [1..${length}] at line ${line}.`
    });
  },

  argumentMismatch(fnName, expectedMin, expectedMax, actual, line, column, source) {
    const sourceLine = getLineText(source, line);
    const expectedText =
      expectedMin === expectedMax
        ? `${expectedMin} ${expectedMin === 1 ? 'input' : 'inputs'}`
        : `${expectedMin} to ${expectedMax} inputs`;
    return new VelvetError({
      category: 'Function Arguments',
      line,
      column,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: `"${fnName}" expects ${expectedText}, but received ${actual}.`,
      reason: 'The number of values passed into the function does not match its definition.',
      suggestion: `Check how "${fnName}" is defined and pass ${expectedText} in parentheses, like ${fnName}(...).`,
      education: 'Functions declare how many inputs (parameters) they need so they have all the information required to run.',
      technical: `Arity mismatch calling "${fnName}": expected ${expectedMin}..${expectedMax}, got ${actual}.`
    });
  },

  typeMismatch(plainEnglish, reason, suggestion, line, column, source, education = '') {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category: 'Type Mismatch',
      line,
      column,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish,
      reason,
      suggestion,
      education:
        education ||
        'Every value has a kind (like number, text, true/false, or list). Keeping kinds clear avoids subtle surprises.',
      technical: `Type mismatch at line ${line}:${column}.`
    });
  },

  ambiguousOrUnsupported(line, column, source, customMessage, suggestion, category = 'Unsupported Instruction') {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category,
      line,
      column,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: customMessage,
      reason: 'Velvet recognises structured English patterns so every program stays predictable and unambiguous.',
      suggestion,
      education: 'Programming languages use clear, predictable patterns so your code always means the exact same thing every time it runs.',
      technical: `${category} at line ${line}:${column}: "${sourceLine.trim()}"`
    });
  },

  safetyLimit(kind, limitValue, line, source) {
    const sourceLine = getLineText(source, line);
    const map = {
      steps: {
        plain: `Program stopped after ${limitValue.toLocaleString()} steps to prevent an infinite loop.`,
        reason: 'A loop ran continuously without reaching a stopping condition.',
        suggestion: 'Check your "while" or "repeat" condition to make sure the variable inside it changes towards stopping.',
        education: 'Computers happily repeat forever unless told when to stop. Execution limits protect your browser from freezing.'
      },
      recursion: {
        plain: `Functions called themselves more than ${limitValue} levels deep.`,
        reason: 'A recursive function kept calling itself without reaching a base case.',
        suggestion: 'Ensure your recursive function has an "if" condition that returns directly without calling itself again.',
        education: 'Each active function call uses memory on the call stack; a base case stops the chain safely.'
      },
      output: {
        plain: `Program output exceeded the safety limit of ${limitValue} lines.`,
        reason: 'A loop printed too many lines in a single run.',
        suggestion: 'Print outside the loop, or reduce the number of repetitions.',
        education: 'Limiting output keeps the workspace responsive and readable.'
      },
      memory: {
        plain: `List or data size exceeded the safety limit (${limitValue.toLocaleString()} items).`,
        reason: 'A list grew too large during execution.',
        suggestion: 'Check loops that add items to a list to make sure they terminate.',
        education: 'Memory safeguards prevent a single program from exhausting your device RAM.'
      }
    };
    const info = map[kind] || map.steps;
    return new VelvetError({
      category: 'Safety Limit',
      line,
      column: 1,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish: info.plain,
      reason: info.reason,
      suggestion: info.suggestion,
      education: info.education,
      technical: `Runtime safety guard "${kind}" reached limit (${limitValue}).`
    });
  },

  graphicsError(plainEnglish, suggestion, line, source) {
    const sourceLine = getLineText(source, line);
    return new VelvetError({
      category: 'Graphics Error',
      line,
      column: 1,
      endColumn: sourceLine.length + 1,
      sourceLine,
      plainEnglish,
      reason: 'A drawing command received missing or invalid coordinates, sizes, or colours.',
      suggestion,
      education: 'Canvas commands use x (left-to-right) and y (top-to-bottom) numbers in pixels, and positive sizes.',
      technical: `Graphics command error at line ${line}.`
    });
  }
};

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
