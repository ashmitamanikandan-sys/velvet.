import { Diagnostics, getLineText } from './errors.js';

export const TokenType = {
  NUMBER: 'NUMBER',
  STRING: 'STRING',
  WORD: 'WORD',
  OP: 'OP',
  LPAREN: 'LPAREN',
  RPAREN: 'RPAREN',
  LBRACKET: 'LBRACKET',
  RBRACKET: 'RBRACKET',
  COMMA: 'COMMA',
  COLON: 'COLON',
  DOT: 'DOT',
  NEWLINE: 'NEWLINE',
  EOF: 'EOF'
};

const OPEN_TO_CLOSE_QUOTE = {
  '"': '"',
  "'": "'",
  '“': '”',
  '‘': '’'
};

export function tokenize(source) {
  if (typeof source !== 'string') {
    throw Diagnostics.ambiguousOrUnsupported(1, 1, '', 'Program source must be text.', 'Pass a string of Velvet source code.');
  }

  const tokens = [];
  let i = 0;
  let line = 1;
  let col = 1;
  const len = source.length;

  const pushToken = (type, value, startLine, startCol, raw = null) => {
    tokens.push({
      type,
      value,
      raw: raw ?? String(value),
      line: startLine,
      column: startCol
    });
  };

  while (i < len) {
    const ch = source[i];

    // Carriage return / newline
    if (ch === '\r') {
      i++;
      if (source[i] === '\n') i++;
      pushToken(TokenType.NEWLINE, '\n', line, col, '\n');
      line++;
      col = 1;
      continue;
    }
    if (ch === '\n') {
      pushToken(TokenType.NEWLINE, '\n', line, col, '\n');
      i++;
      line++;
      col = 1;
      continue;
    }

    // Horizontal whitespace
    if (ch === ' ' || ch === '\t') {
      i++;
      col++;
      continue;
    }

    // Comments (# ... to end of line)
    if (ch === '#') {
      while (i < len && source[i] !== '\n' && source[i] !== '\r') {
        i++;
        col++;
      }
      continue;
    }

    // Strings (straight or smart quotes)
    if (OPEN_TO_CLOSE_QUOTE[ch]) {
      const startLine = line;
      const startCol = col;
      const openQuote = ch;
      const closeQuote = OPEN_TO_CLOSE_QUOTE[ch];
      i++;
      col++;
      let value = '';
      let closed = false;

      while (i < len) {
        const c = source[i];
        if (c === '\n' || c === '\r') {
          break;
        }
        if (c === '\\') {
          i++;
          col++;
          if (i >= len || source[i] === '\n' || source[i] === '\r') break;
          const esc = source[i];
          if (esc === 'n') value += '\n';
          else if (esc === 't') value += '\t';
          else if (esc === '\\') value += '\\';
          else if (esc === openQuote || esc === closeQuote || esc === '"' || esc === "'") value += esc;
          else value += esc;
          i++;
          col++;
          continue;
        }
        // Accept matching closing quote (or straight quote closing curly quote if user mixed)
        if (c === closeQuote || (openQuote === '“' && c === '"') || (openQuote === '‘' && c === "'")) {
          closed = true;
          i++;
          col++;
          break;
        }
        value += c;
        i++;
        col++;
      }

      if (!closed) {
        throw Diagnostics.unclosedString(startLine, startCol, openQuote, source);
      }

      pushToken(TokenType.STRING, value, startLine, startCol, `${openQuote}${value}${closeQuote}`);
      continue;
    }

    // Numbers (digits, optional decimal point followed by digits)
    if (isDigit(ch)) {
      const startCol = col;
      let numStr = '';
      while (i < len && isDigit(source[i])) {
        numStr += source[i++];
        col++;
      }
      if (source[i] === '.' && isDigit(source[i + 1])) {
        numStr += '.';
        i++;
        col++;
        while (i < len && isDigit(source[i])) {
          numStr += source[i++];
          col++;
        }
      }
      pushToken(TokenType.NUMBER, Number(numStr), line, startCol, numStr);
      continue;
    }

    // Words / identifiers (case preserved in .value, lowercase helper via .lower)
    if (isWordStart(ch)) {
      const startCol = col;
      let word = '';
      while (i < len && isWordPart(source[i])) {
        word += source[i++];
        col++;
      }
      tokens.push({
        type: TokenType.WORD,
        value: word,
        lower: word.toLowerCase(),
        raw: word,
        line,
        column: startCol
      });
      continue;
    }

    // Two-character comparison operators
    const two = source.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<=' || two === '>=') {
      pushToken(TokenType.OP, two, line, col, two);
      i += 2;
      col += 2;
      continue;
    }

    // Single-character punctuation and operators
    const startCol = col;
    if (ch === '(') {
      pushToken(TokenType.LPAREN, '(', line, startCol);
      i++; col++; continue;
    }
    if (ch === ')') {
      pushToken(TokenType.RPAREN, ')', line, startCol);
      i++; col++; continue;
    }
    if (ch === '[') {
      pushToken(TokenType.LBRACKET, '[', line, startCol);
      i++; col++; continue;
    }
    if (ch === ']') {
      pushToken(TokenType.RBRACKET, ']', line, startCol);
      i++; col++; continue;
    }
    if (ch === ',') {
      pushToken(TokenType.COMMA, ',', line, startCol);
      i++; col++; continue;
    }
    if (ch === ':') {
      pushToken(TokenType.COLON, ':', line, startCol);
      i++; col++; continue;
    }
    if (ch === '.') {
      pushToken(TokenType.DOT, '.', line, startCol);
      i++; col++; continue;
    }
    if ('+-*/%^=<>'.includes(ch)) {
      pushToken(TokenType.OP, ch, line, startCol);
      i++; col++; continue;
    }

    // Stray closing curly quote
    if (ch === '”' || ch === '’') {
      throw Diagnostics.ambiguousOrUnsupported(
        line,
        col,
        source,
        `Unexpected closing quotation mark (${ch}) with no opening quote before it.`,
        `Add an opening quote before the text, or remove this extra ${ch}.`,
        'Missing Quotation Mark'
      );
    }

    // Semicolon as statement separator or gentle hint
    if (ch === ';') {
      pushToken(TokenType.NEWLINE, ';', line, startCol, ';');
      i++; col++; continue;
    }

    // Unsupported character
    const srcLine = getLineText(source, line);
    throw Diagnostics.ambiguousOrUnsupported(
      line,
      col,
      source,
      `Unexpected symbol "${ch}" in Velvet code.`,
      srcLine.includes('“') || srcLine.includes('”')
        ? 'Check quotation marks around your text.'
        : 'Remove this symbol or place text inside quotation marks like "...".',
      'Spelling & Syntax'
    );
  }

  pushToken(TokenType.EOF, '', line, col, '');
  return tokens;
}

/**
 * Splits a flat token array into logical statement lines,
 * allowing multi-line bracketed lists `[ ... ]` and parenthesized expressions `( ... )`.
 */
export function groupLogicalLines(tokens) {
  const lines = [];
  let current = [];
  let currentLineNum = null;
  let bracketDepth = 0;
  let parenDepth = 0;

  for (const tok of tokens) {
    if (tok.type === TokenType.EOF) break;
    if (tok.type === TokenType.NEWLINE) {
      if (bracketDepth === 0 && parenDepth === 0) {
        if (current.length > 0) {
          lines.push({ line: currentLineNum, tokens: current });
          current = [];
          currentLineNum = null;
        }
      }
      continue;
    }

    if (currentLineNum === null) currentLineNum = tok.line;
    if (tok.type === TokenType.LBRACKET) bracketDepth++;
    else if (tok.type === TokenType.RBRACKET && bracketDepth > 0) bracketDepth--;
    else if (tok.type === TokenType.LPAREN) parenDepth++;
    else if (tok.type === TokenType.RPAREN && parenDepth > 0) parenDepth--;

    current.push(tok);
  }

  if (current.length > 0) {
    lines.push({ line: currentLineNum, tokens: current });
  }

  return lines;
}

function isDigit(ch) {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

function isWordStart(ch) {
  return ch !== undefined && ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_');
}

function isWordPart(ch) {
  return isWordStart(ch) || isDigit(ch);
}
