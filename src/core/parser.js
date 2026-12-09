import { tokenize, groupLogicalLines, TokenType } from './lexer.js';
import { Diagnostics, findClosestMatch, getLineText } from './errors.js';
import { RESERVED_WORDS } from './grammar.js';

export const NAMED_COLORS = new Set([
  'black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink',
  'violet', 'indigo', 'cyan', 'teal', 'lime', 'magenta', 'brown', 'gray', 'grey',
  'silver', 'gold', 'navy', 'maroon', 'olive', 'coral', 'salmon', 'crimson',
  'turquoise', 'lavender', 'beige', 'ivory', 'burgundy', 'rose', 'plum', 'sky',
  'skyblue', 'forest', 'forestgreen', 'amber', 'peach', 'mint', 'transparent', 'none'
]);

const KNOWN_COMMAND_STARTERS = [
  'remember', 'store', 'save', 'keep', 'set', 'change', 'make', 'let',
  'add', 'increase', 'increment', 'subtract', 'take', 'decrease', 'reduce',
  'multiply', 'divide', 'append', 'push', 'remove', 'delete',
  'say', 'print', 'display', 'show', 'write', 'ask',
  'if', 'otherwise', 'else', 'end',
  'repeat', 'while', 'for', 'count', 'break', 'stop', 'continue', 'skip',
  'define', 'function', 'return', 'give', 'call', 'run',
  'draw', 'clear', 'move', 'rotate', 'scale', 'reset', 'restore', 'every', 'when', 'on', 'wait', 'no'
];

export function parse(source) {
  const tokens = tokenize(source);
  const logicalLines = groupLogicalLines(tokens);
  const parser = new Parser(logicalLines, source);
  const body = parser.parseBlock(null);
  return {
    type: 'Program',
    body
  };
}

class Parser {
  constructor(lines, source) {
    this.lines = lines;
    this.source = source;
    this.pos = 0;
  }

  peekLine() {
    return this.lines[this.pos] || null;
  }

  consumeLine() {
    return this.lines[this.pos++] || null;
  }

  parseBlock(stopContext) {
    const body = [];

    while (this.pos < this.lines.length) {
      const lineObj = this.peekLine();
      const first = lineObj.tokens[0];
      const firstLower = first.type === TokenType.WORD ? first.lower : '';

      if (firstLower === 'end') {
        // Optional `end if`, `end loop`, `end repeat`, `end while`, `end for`, `end define`
        if (lineObj.tokens.length > 2) {
          throw Diagnostics.ambiguousOrUnsupported(
            lineObj.line,
            first.column,
            this.source,
            'Unexpected extra words after "end".',
            'Write "end" on its own line to close a block.',
            'Spelling & Syntax'
          );
        }
        if (!stopContext) {
          throw Diagnostics.unexpectedEnd(lineObj.line, this.source);
        }
        this.consumeLine();
        return body;
      }

      if (firstLower === 'otherwise' || firstLower === 'else') {
        if (!stopContext || stopContext.kind !== 'if') {
          throw Diagnostics.unexpectedOtherwise(lineObj.line, this.source);
        }
        return body;
      }

      body.push(this.parseStatement());
    }

    if (stopContext) {
      throw Diagnostics.unclosedBlock(stopContext.label, stopContext.openLine, this.source);
    }

    return body;
  }

  parseStatement() {
    const lineObj = this.consumeLine();
    let toks = lineObj.tokens;
    const lineNum = lineObj.line;

    // Strip optional polite prefix "please"
    if (toks.length > 1 && isWord(toks[0], 'please')) {
      toks = toks.slice(1);
    }

    const head = toks[0];
    const headLower = head.type === TokenType.WORD ? head.lower : '';

    // 1. Output: say / print / display / write / show
    if (['say', 'print', 'display', 'write'].includes(headLower) || (headLower === 'show' && !isGraphicsShow(toks))) {
      if (toks.length < 2) {
        throw Diagnostics.ambiguousOrUnsupported(
          lineNum,
          head.column,
          this.source,
          `"${head.value}" needs something to display.`,
          `Try:\n${head.lower} "Hello, world!"`,
          'Spelling & Syntax'
        );
      }
      const args = this.parseExpressionList(toks.slice(1), lineNum);
      return { type: 'PrintStatement', expressions: args, line: lineNum, column: head.column };
    }

    // 2. Variable creation: remember <expr> as <name> (aliases: store, save, keep)
    if (['remember', 'store', 'save', 'keep'].includes(headLower)) {
      if (headLower === 'save' && toks.length === 2 && isWord(toks[1], 'canvas')) {
        return { type: 'GraphicsStatement', command: 'save', args: [], line: lineNum, column: head.column };
      }
      if (headLower === 'save' && toks.length >= 3 && isWord(toks[1], 'canvas') && isWord(toks[2], 'state')) {
        return { type: 'GraphicsStatement', command: 'save', args: [], line: lineNum, column: head.column };
      }
      return this.parseRemember(toks, lineNum);
    }

    // 3. Variable creation/assignment: let <name> be/equal <expr>
    if (headLower === 'let') {
      return this.parseLet(toks, lineNum);
    }

    // 4. Assignment or Graphics "set ..."
    if (headLower === 'set' || headLower === 'change') {
      const gfx = this.tryParseSetGraphics(toks, lineNum);
      if (gfx) return gfx;
      return this.parseSet(toks, lineNum);
    }

    // 5. "make ..." (Graphics background/canvas OR make <var> equal to <expr>)
    if (headLower === 'make') {
      const gfx = this.tryParseMakeGraphics(toks, lineNum);
      if (gfx) return gfx;
      return this.parseMakeVar(toks, lineNum);
    }

    // 6. "add <expr> to <target>" / "append <expr> to <target>" / "push <expr> to <target>"
    if (headLower === 'add' || headLower === 'append' || headLower === 'push') {
      return this.parseAddOrAppend(toks, lineNum, headLower);
    }

    // 7. "increase <name> by <expr>" / "increment <name> by <expr>"
    if (headLower === 'increase' || headLower === 'increment') {
      return this.parseStepUpdate(toks, lineNum, 'add', 'by');
    }

    // 8. "decrease <name> by <expr>" / "reduce <name> by <expr>"
    if (headLower === 'decrease' || headLower === 'reduce') {
      return this.parseStepUpdate(toks, lineNum, 'subtract', 'by');
    }

    // 9. "subtract <expr> from <name>" / "take <expr> from <name>"
    if (headLower === 'subtract' || headLower === 'take') {
      return this.parseSubtractFrom(toks, lineNum);
    }

    // 10. "multiply <name> by <expr>" / "divide <name> by <expr>"
    if (headLower === 'multiply' || headLower === 'divide') {
      return this.parseStepUpdate(toks, lineNum, headLower, 'by');
    }

    // 11. "remove ..." / "delete ..."
    if (headLower === 'remove' || headLower === 'delete') {
      return this.parseRemove(toks, lineNum);
    }

    // 12. "ask <prompt> as <name>"
    if (headLower === 'ask') {
      return this.parseAsk(toks, lineNum);
    }

    // 13. Conditions: "if <cond> [then]"
    if (headLower === 'if') {
      return this.parseIf(toks, lineNum);
    }

    // 14. Loops: repeat / while / for / count / keep going
    if (headLower === 'repeat') {
      return this.parseRepeat(toks, lineNum);
    }
    if (headLower === 'while') {
      return this.parseWhile(toks.slice(1), lineNum, 'while');
    }
    if (headLower === 'keep' || (headLower === 'as' && isWord(toks[1], 'long') && isWord(toks[2], 'as'))) {
      // handled if `as long as <cond>`
      if (headLower === 'as') {
        return this.parseWhile(toks.slice(3), lineNum, 'as long as');
      }
    }
    if (headLower === 'for' || headLower === 'count') {
      return this.parseForOrCount(toks, lineNum);
    }
    if (headLower === 'break' || (headLower === 'stop' && (toks.length === 1 || isWord(toks[1], 'loop'))) || (headLower === 'leave' && isWord(toks[1], 'loop'))) {
      return { type: 'BreakStatement', line: lineNum, column: head.column };
    }
    if (headLower === 'continue' || headLower === 'skip' || (headLower === 'next' && isWord(toks[1], 'iteration'))) {
      return { type: 'ContinueStatement', line: lineNum, column: head.column };
    }

    // 15. Functions: define / function / return / give back / call / run
    if (headLower === 'define' || headLower === 'function') {
      return this.parseFunctionDef(toks, lineNum);
    }
    if (headLower === 'return' || (headLower === 'give' && isWord(toks[1], 'back'))) {
      const exprToks = headLower === 'return' ? toks.slice(1) : toks.slice(2);
      const value = exprToks.length > 0 ? this.parseExpression(exprToks, lineNum) : null;
      return { type: 'ReturnStatement', value, line: lineNum, column: head.column };
    }
    if (headLower === 'call' || headLower === 'run') {
      const expr = this.parseCallTokens(toks, lineNum);
      return { type: 'ExpressionStatement', expression: expr, line: lineNum, column: head.column };
    }

    // 16. Creative / Graphics / Events / Timing
    if (['draw', 'clear', 'move', 'rotate', 'scale', 'reset', 'restore', 'no', 'every', 'when', 'on', 'wait'].includes(headLower)) {
      return this.parseCreativeStatement(toks, lineNum);
    }

    // 17. Direct function call expression statement: e.g. `square(5)` or `sort_list(items)`
    if (head.type === TokenType.WORD && toks.length >= 3 && toks[1].type === TokenType.LPAREN) {
      const expr = this.parseExpression(toks, lineNum);
      if (expr.type === 'CallExpression') {
        return { type: 'ExpressionStatement', expression: expr, line: lineNum, column: head.column };
      }
    }

    // 18. Helpful diagnostics for common mistakes (e.g., `x = 10` or typos)
    if (head.type === TokenType.WORD && toks[1]?.type === TokenType.OP && toks[1].value === '=') {
      const right = toks.slice(2);
      const rhsText = right.map(t => t.raw).join(' ') || '0';
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[1].column,
        this.source,
        `Use Velvet's natural assignment syntax instead of "=".`,
        `Try one of these:\nremember ${rhsText} as ${head.value}\nset ${head.value} to ${rhsText}`,
        'Spelling & Syntax'
      );
    }

    if (head.type === TokenType.WORD) {
      const closest = findClosestMatch(headLower, KNOWN_COMMAND_STARTERS, 2);
      if (closest) {
        const lineText = getLineText(this.source, lineNum);
        const err = Diagnostics.ambiguousOrUnsupported(
          lineNum,
          head.column,
          this.source,
          `I did not recognise the instruction "${head.value}". Did you mean "${closest}"?`,
          `Try replacing "${head.value}" with "${closest}".`,
          'Spelling & Syntax'
        );
        err.fix = {
          label: `Replace "${head.value}" with "${closest}"`,
          line: lineNum,
          replacement: lineText.replace(new RegExp(`\\b${head.value}\\b`), closest)
        };
        throw err;
      }
    }

    throw Diagnostics.ambiguousOrUnsupported(
      lineNum,
      head.column,
      this.source,
      `I could not understand the instruction on line ${lineNum}.`,
      'Try starting with a Velvet instruction like "say", "remember ... as ...", "set ... to ...", "if ...", "repeat ... times", or "define ...".'
    );
  }

  parseRemember(toks, lineNum) {
    // remember <expr> as <ident>  (also allow: remember <ident> as <expr> -> detect & guide!)
    const asIdx = findLastTopLevelWord(toks, 'as', 1);
    if (asIdx === -1) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        `"${toks[0].value}" needs "as" followed by a variable name.`,
        `Try:\nremember 10 as score`,
        'Spelling & Syntax'
      );
    }
    const exprToks = toks.slice(1, asIdx);
    const targetToks = toks.slice(asIdx + 1);
    if (exprToks.length === 0 || targetToks.length !== 1 || targetToks[0].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[asIdx].column,
        this.source,
        'Expected a single variable name after "as".',
        'For example: remember 10 as score',
        'Spelling & Syntax'
      );
    }
    const nameTok = targetToks[0];
    this.assertValidVarName(nameTok, lineNum);
    const value = this.parseExpression(exprToks, lineNum);
    return {
      type: 'DeclareStatement',
      name: nameTok.value,
      value,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseLet(toks, lineNum) {
    // let <ident> be|equal <expr>  (or `let <ident> = <expr>` rejected with guidance or accepted? Spec shows `let score be 10`)
    if (toks.length < 4) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        '"let" needs a variable name, "be" (or "equal"), and a value.',
        'Try:\nlet score be 10',
        'Spelling & Syntax'
      );
    }
    const nameTok = toks[1];
    if (nameTok.type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, nameTok.column, this.source, 'Expected a variable name after "let".', 'Try: let score be 10');
    }
    this.assertValidVarName(nameTok, lineNum);

    let exprStart = 2;
    if (isWord(toks[2], 'be') || isWord(toks[2], 'equal')) {
      exprStart = 3;
      if (isWord(toks[3], 'to')) exprStart = 4;
    } else if (toks[2].type === TokenType.OP && toks[2].value === '=') {
      exprStart = 3;
    } else {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[2].column,
        this.source,
        `Expected "be" after "${nameTok.value}".`,
        `Try:\nlet ${nameTok.value} be ...`
      );
    }
    if (exprStart >= toks.length) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Missing value after "be".', `Try:\nlet ${nameTok.value} be 10`);
    }
    const value = this.parseExpression(toks.slice(exprStart), lineNum);
    return {
      type: 'LetStatement',
      name: nameTok.value,
      value,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseSet(toks, lineNum) {
    // Pattern A: set item <index> of <list> to <expr>
    if (isWord(toks[1], 'item')) {
      const ofIdx = findTopLevelWord(toks, 'of', 2);
      const toIdx = findLastTopLevelWord(toks, 'to', ofIdx + 1);
      if (ofIdx !== -1 && toIdx !== -1) {
        const indexExpr = this.parseExpression(toks.slice(2, ofIdx), lineNum);
        const listToks = toks.slice(ofIdx + 1, toIdx);
        const valueExpr = this.parseExpression(toks.slice(toIdx + 1), lineNum);
        if (listToks.length !== 1 || listToks[0].type !== TokenType.WORD) {
          throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Expected a list variable name after "of".', 'Try: set item 1 of fruits to "pear"');
        }
        return {
          type: 'SetListItemStatement',
          listName: listToks[0].value,
          index: indexExpr,
          value: valueExpr,
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    // Pattern B: set <list>[<index>] to <expr>
    const toIdx = findLastTopLevelWord(toks, 'to', 1);
    if (toIdx === -1) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        `"${toks[0].value}" needs "to" before the new value.`,
        'Try:\nset score to 10',
        'Spelling & Syntax'
      );
    }

    const targetToks = toks.slice(1, toIdx);
    const valueToks = toks.slice(toIdx + 1);
    if (valueToks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[toIdx].column, this.source, 'Missing value after "to".', 'Try: set score to 10');
    }

    if (targetToks.length >= 4 && targetToks[0].type === TokenType.WORD && targetToks[1].type === TokenType.LBRACKET && targetToks[targetToks.length - 1].type === TokenType.RBRACKET) {
      const indexExpr = this.parseExpression(targetToks.slice(2, -1), lineNum);
      const valueExpr = this.parseExpression(valueToks, lineNum);
      return {
        type: 'SetListItemStatement',
        listName: targetToks[0].value,
        index: indexExpr,
        value: valueExpr,
        line: lineNum,
        column: toks[0].column
      };
    }

    if (targetToks.length !== 1 || targetToks[0].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[1]?.column || 1, this.source, 'Expected a variable name before "to".', 'Try: set score to 10');
    }
    this.assertValidVarName(targetToks[0], lineNum);
    const value = this.parseExpression(valueToks, lineNum);
    return {
      type: 'AssignStatement',
      name: targetToks[0].value,
      value,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseMakeVar(toks, lineNum) {
    // make <name> equal [to] <expr> | make <name> be <expr>
    if (toks.length < 4 || toks[1].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        'Could not understand "make" instruction.',
        'Try:\nset score to 10\nor for canvas background:\nmake the background "black"',
        'Ambiguous Instruction'
      );
    }
    const nameTok = toks[1];
    let exprStart = -1;
    if (isWord(toks[2], 'equal') && isWord(toks[3], 'to')) exprStart = 4;
    else if (isWord(toks[2], 'equal') || isWord(toks[2], 'be') || isWord(toks[2], 'to')) exprStart = 3;

    if (exprStart === -1 || exprStart >= toks.length) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        `Did you mean "set ${nameTok.value} to ..." or "remember ... as ${nameTok.value}"?`,
        `Try:\nset ${nameTok.value} to 10`,
        'Ambiguous Instruction'
      );
    }
    this.assertValidVarName(nameTok, lineNum);
    const value = this.parseExpression(toks.slice(exprStart), lineNum);
    return { type: 'AssignStatement', name: nameTok.value, value, line: lineNum, column: toks[0].column };
  }

  parseAddOrAppend(toks, lineNum, verb) {
    const toIdx = findLastTopLevelWord(toks, 'to', 1);
    if (toIdx === -1) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        `"${verb}" needs "to" followed by a variable or list name.`,
        `Try:\n${verb} 5 to score\nor\n${verb} "mango" to fruits`,
        'Ambiguous Instruction'
      );
    }
    const exprToks = toks.slice(1, toIdx);
    const targetToks = toks.slice(toIdx + 1);
    if (exprToks.length === 0 || targetToks.length !== 1 || targetToks[0].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[toIdx].column, this.source, 'Expected a variable or list name after "to".', `Try: ${verb} 5 to score`);
    }
    this.assertValidVarName(targetToks[0], lineNum);
    const value = this.parseExpression(exprToks, lineNum);
    return {
      type: verb === 'add' ? 'AddToStatement' : 'AppendStatement',
      target: targetToks[0].value,
      value,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseStepUpdate(toks, lineNum, op, prep) {
    // e.g. increase score by 5 / multiply score by 2
    const prepIdx = findLastTopLevelWord(toks, prep, 1);
    if (prepIdx === -1) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        `"${toks[0].value}" needs "${prep}" followed by a number.`,
        `Try:\n${toks[0].lower} score ${prep} 5`
      );
    }
    const targetToks = toks.slice(1, prepIdx);
    const valueToks = toks.slice(prepIdx + 1);
    if (targetToks.length !== 1 || targetToks[0].type !== TokenType.WORD || valueToks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, `Expected a variable name before "${prep}" and a value after it.`, `Try: ${toks[0].lower} score ${prep} 5`);
    }
    this.assertValidVarName(targetToks[0], lineNum);
    const value = this.parseExpression(valueToks, lineNum);
    return {
      type: 'CompoundUpdateStatement',
      op,
      target: targetToks[0].value,
      value,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseSubtractFrom(toks, lineNum) {
    const fromIdx = findLastTopLevelWord(toks, 'from', 1);
    if (fromIdx === -1) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, `"${toks[0].value}" needs "from" followed by a variable name.`, `Try:\nsubtract 5 from score`);
    }
    const valueToks = toks.slice(1, fromIdx);
    const targetToks = toks.slice(fromIdx + 1);
    if (targetToks.length !== 1 || targetToks[0].type !== TokenType.WORD || valueToks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[fromIdx].column, this.source, 'Expected a variable name after "from".', 'Try: subtract 5 from score');
    }
    this.assertValidVarName(targetToks[0], lineNum);
    return {
      type: 'CompoundUpdateStatement',
      op: 'subtract',
      target: targetToks[0].value,
      value: this.parseExpression(valueToks, lineNum),
      line: lineNum,
      column: toks[0].column
    };
  }

  parseRemove(toks, lineNum) {
    // remove item <idx> from <list>  OR  remove <value> from <list>
    const fromIdx = findLastTopLevelWord(toks, 'from', 1);
    if (fromIdx === -1) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, `"${toks[0].value}" needs "from" followed by a list name.`, 'Try:\nremove "banana" from fruits\nor\nremove item 1 from fruits');
    }
    const targetToks = toks.slice(fromIdx + 1);
    if (targetToks.length !== 1 || targetToks[0].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[fromIdx].column, this.source, 'Expected a list name after "from".', 'Try: remove "banana" from fruits');
    }
    const leftToks = toks.slice(1, fromIdx);
    if (leftToks.length >= 2 && isWord(leftToks[0], 'item')) {
      return {
        type: 'RemoveListStatement',
        mode: 'index',
        listName: targetToks[0].value,
        expr: this.parseExpression(leftToks.slice(1), lineNum),
        line: lineNum,
        column: toks[0].column
      };
    }
    if (leftToks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Missing item to remove before "from".', 'Try: remove "banana" from fruits');
    }
    return {
      type: 'RemoveListStatement',
      mode: 'value',
      listName: targetToks[0].value,
      expr: this.parseExpression(leftToks, lineNum),
      line: lineNum,
      column: toks[0].column
    };
  }

  parseAsk(toks, lineNum) {
    // ask <prompt> as <name>
    // ask <prompt> and remember/store it as/in <name>
    let asIdx = findLastTopLevelWord(toks, 'as', 1);
    let exprEnd = asIdx;
    let nameIdx = asIdx + 1;

    if (asIdx === -1) {
      const inIdx = findLastTopLevelWord(toks, 'in', 1);
      if (inIdx !== -1 && inIdx + 1 === toks.length - 1) {
        // check `and store in <name>` or `and remember in <name>`
        exprEnd = inIdx;
        if (exprEnd >= 3 && isWord(toks[exprEnd - 2], 'and') && (isWord(toks[exprEnd - 1], 'store') || isWord(toks[exprEnd - 1], 'remember') || isWord(toks[exprEnd - 1], 'save'))) {
          exprEnd -= 2;
        }
        nameIdx = inIdx + 1;
      }
    } else {
      // trim optional `and remember it` / `and store it` before `as`
      if (exprEnd >= 4 && isWord(toks[exprEnd - 3], 'and') && (isWord(toks[exprEnd - 2], 'remember') || isWord(toks[exprEnd - 2], 'store') || isWord(toks[exprEnd - 2], 'save')) && isWord(toks[exprEnd - 1], 'it')) {
        exprEnd -= 3;
      }
    }

    if (exprEnd <= 1 || nameIdx !== toks.length - 1 || toks[nameIdx].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        toks[0].column,
        this.source,
        '"ask" needs a question followed by "as" and a variable name.',
        'Try:\nask "What is your name?" as name',
        'Spelling & Syntax'
      );
    }

    this.assertValidVarName(toks[nameIdx], lineNum);
    const prompt = this.parseExpression(toks.slice(1, exprEnd), lineNum);
    return {
      type: 'AskStatement',
      prompt,
      target: toks[nameIdx].value,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseIf(toks, lineNum) {
    let condToks = toks.slice(1);
    if (condToks.length > 0 && isWord(condToks[condToks.length - 1], 'then')) {
      condToks = condToks.slice(0, -1);
    }
    if (condToks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, '"if" needs a condition to check.', 'Try:\nif age is greater than 15\n  say "Welcome!"\nend');
    }

    const branches = [
      {
        condition: this.parseExpression(condToks, lineNum),
        body: this.parseBlock({ kind: 'if', label: 'if', openLine: lineNum }),
        line: lineNum
      }
    ];
    let elseBody = null;

    while (this.pos < this.lines.length) {
      const next = this.peekLine();
      const first = next.tokens[0];
      if (!isWord(first, 'otherwise') && !isWord(first, 'else')) {
        break;
      }
      this.consumeLine();
      const rest = next.tokens.slice(1);

      if (rest.length > 0 && isWord(rest[0], 'if')) {
        let elifCond = rest.slice(1);
        if (elifCond.length > 0 && isWord(elifCond[elifCond.length - 1], 'then')) {
          elifCond = elifCond.slice(0, -1);
        }
        if (elifCond.length === 0) {
          throw Diagnostics.ambiguousOrUnsupported(next.line, first.column, this.source, '"otherwise if" needs a condition.', 'Try: otherwise if score >= 50');
        }
        branches.push({
          condition: this.parseExpression(elifCond, next.line),
          body: this.parseBlock({ kind: 'if', label: 'if', openLine: lineNum }),
          line: next.line
        });
      } else {
        if (rest.length > 0) {
          throw Diagnostics.ambiguousOrUnsupported(next.line, first.column, this.source, '"otherwise" should appear on its own line (or use "otherwise if ...").', 'Try:\notherwise\n  say "Try again"\nend');
        }
        elseBody = this.parseBlock({ kind: 'if-else', label: 'otherwise', openLine: next.line });
        break;
      }
    }

    return {
      type: 'IfStatement',
      branches,
      elseBody,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseRepeat(toks, lineNum) {
    if (toks.length < 2) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, '"repeat" needs a count or condition.', 'Try:\nrepeat 5 times\n  say "Hello!"\nend');
    }
    if (isWord(toks[1], 'while')) {
      return this.parseWhile(toks.slice(2), lineNum, 'repeat while');
    }
    if (isWord(toks[1], 'until')) {
      if (toks.length < 3) {
        throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, '"repeat until" needs a condition.', 'Try: repeat until count equals 5');
      }
      const condition = this.parseExpression(toks.slice(2), lineNum);
      const body = this.parseBlock({ kind: 'loop', label: 'repeat until', openLine: lineNum });
      return {
        type: 'WhileStatement',
        condition: { type: 'UnaryExpression', operator: 'not', operand: condition, line: lineNum },
        body,
        line: lineNum,
        column: toks[0].column
      };
    }

    let countToks = toks.slice(1);
    if (isWord(countToks[countToks.length - 1], 'times') || isWord(countToks[countToks.length - 1], 'time')) {
      countToks = countToks.slice(0, -1);
    }
    if (countToks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Specify how many times to repeat.', 'Try: repeat 5 times');
    }
    const count = this.parseExpression(countToks, lineNum);
    const body = this.parseBlock({ kind: 'loop', label: 'repeat', openLine: lineNum });
    return {
      type: 'RepeatTimesStatement',
      count,
      body,
      line: lineNum,
      column: toks[0].column
    };
  }

  parseWhile(condToks, lineNum, label) {
    if (condToks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, 1, this.source, `"${label}" needs a condition.`, 'Try:\nwhile score < 10\n  add 1 to score\nend');
    }
    const condition = this.parseExpression(condToks, lineNum);
    const body = this.parseBlock({ kind: 'loop', label, openLine: lineNum });
    return {
      type: 'WhileStatement',
      condition,
      body,
      line: lineNum,
      column: 1
    };
  }

  parseForOrCount(toks, lineNum) {
    // Pattern 1: for each|every <var> in <list>
    if (isWord(toks[0], 'for') && (isWord(toks[1], 'each') || isWord(toks[1], 'every'))) {
      const inIdx = findTopLevelWord(toks, 'in', 2);
      if (inIdx === -1 || inIdx !== 3 || toks[2].type !== TokenType.WORD) {
        throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Expected "for each <name> in <list>".', 'Try:\nfor each fruit in fruits\n  say fruit\nend');
      }
      this.assertValidVarName(toks[2], lineNum);
      const iterable = this.parseExpression(toks.slice(inIdx + 1), lineNum);
      const body = this.parseBlock({ kind: 'loop', label: 'for each', openLine: lineNum });
      return {
        type: 'ForEachStatement',
        variable: toks[2].value,
        iterable,
        body,
        line: lineNum,
        column: toks[0].column
      };
    }

    // Pattern 2: count from <start> to <end> [by <step>] as <var>
    // Pattern 3: for <var> from <start> to <end> [by <step>]
    if (isWord(toks[0], 'count')) {
      const fromIdx = findTopLevelWord(toks, 'from', 1);
      const toIdx = findTopLevelWord(toks, 'to', fromIdx + 1);
      const asIdx = findLastTopLevelWord(toks, 'as', toIdx + 1);
      if (fromIdx !== 1 || toIdx === -1 || asIdx === -1 || asIdx + 1 !== toks.length - 1 || toks[asIdx + 1].type !== TokenType.WORD) {
        throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Expected "count from <start> to <end> as <name>".', 'Try:\ncount from 1 to 5 as i\n  say i\nend');
      }
      const byIdx = findTopLevelWord(toks, 'by', toIdx + 1);
      const start = this.parseExpression(toks.slice(fromIdx + 1, toIdx), lineNum);
      const end = this.parseExpression(toks.slice(toIdx + 1, byIdx !== -1 && byIdx < asIdx ? byIdx : asIdx), lineNum);
      const step = byIdx !== -1 && byIdx < asIdx ? this.parseExpression(toks.slice(byIdx + 1, asIdx), lineNum) : null;
      this.assertValidVarName(toks[asIdx + 1], lineNum);
      const body = this.parseBlock({ kind: 'loop', label: 'count', openLine: lineNum });
      return {
        type: 'CountRangeStatement',
        variable: toks[asIdx + 1].value,
        start,
        end,
        step,
        body,
        line: lineNum,
        column: toks[0].column
      };
    }

    // for <var> from <start> to <end> [by <step>]
    if (toks.length >= 6 && toks[1].type === TokenType.WORD && isWord(toks[2], 'from')) {
      const toIdx = findTopLevelWord(toks, 'to', 3);
      if (toIdx !== -1) {
        const byIdx = findTopLevelWord(toks, 'by', toIdx + 1);
        const start = this.parseExpression(toks.slice(3, toIdx), lineNum);
        const end = this.parseExpression(toks.slice(toIdx + 1, byIdx !== -1 ? byIdx : toks.length), lineNum);
        const step = byIdx !== -1 ? this.parseExpression(toks.slice(byIdx + 1), lineNum) : null;
        this.assertValidVarName(toks[1], lineNum);
        const body = this.parseBlock({ kind: 'loop', label: 'for', openLine: lineNum });
        return {
          type: 'CountRangeStatement',
          variable: toks[1].value,
          start,
          end,
          step,
          body,
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    throw Diagnostics.ambiguousOrUnsupported(
      lineNum,
      toks[0].column,
      this.source,
      'Could not understand this loop.',
      'Try:\nfor each item in items\nor\ncount from 1 to 5 as i'
    );
  }

  parseFunctionDef(toks, lineNum) {
    // define <name> [with <p1>, <p2> | with <p1> and <p2>]
    // also support: define <name>(<p1>, <p2>)
    if (toks.length < 2 || toks[1].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Expected a function name after "define".', 'Try:\ndefine square with number\n  return number multiplied by number\nend');
    }
    const nameTok = toks[1];
    this.assertValidVarName(nameTok, lineNum);
    const params = [];

    if (toks.length > 2) {
      let paramToks = toks.slice(2);
      if (paramToks[0].type === TokenType.LPAREN && paramToks[paramToks.length - 1].type === TokenType.RPAREN) {
        paramToks = paramToks.slice(1, -1);
      } else if (isWord(paramToks[0], 'with')) {
        paramToks = paramToks.slice(1);
      } else {
        throw Diagnostics.ambiguousOrUnsupported(lineNum, paramToks[0].column, this.source, 'Use "with" before function parameters.', `Try: define ${nameTok.value} with number`);
      }

      for (let i = 0; i < paramToks.length; i++) {
        const t = paramToks[i];
        if (t.type === TokenType.COMMA || isWord(t, 'and')) continue;
        if (t.type !== TokenType.WORD) {
          throw Diagnostics.ambiguousOrUnsupported(lineNum, t.column, this.source, 'Function parameters must be simple names.', `Try: define ${nameTok.value} with a, b`);
        }
        this.assertValidVarName(t, lineNum);
        params.push(t.value);
      }
    }

    const body = this.parseBlock({ kind: 'function', label: `define ${nameTok.value}`, openLine: lineNum });
    return {
      type: 'FunctionDeclaration',
      name: nameTok.value,
      params,
      body,
      line: lineNum,
      column: toks[0].column
    };
  }

  tryParseSetGraphics(toks, lineNum) {
    // Strip optional "the" after "set"
    let t = toks.slice(1);
    if (isWord(t[0], 'the')) t = t.slice(1);
    if (t.length === 0) return null;

    // set canvas size to <w> by <h>
    if (isWord(t[0], 'canvas') && isWord(t[1], 'size')) {
      const toIdx = findTopLevelWord(t, 'to', 2);
      const byIdx = findTopLevelWord(t, 'by', toIdx + 1);
      if (toIdx !== -1 && byIdx !== -1) {
        return {
          type: 'GraphicsStatement',
          command: 'canvasSize',
          args: [this.parseExpression(t.slice(toIdx + 1, byIdx), lineNum), this.parseExpression(t.slice(byIdx + 1), lineNum)],
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    // set background [colour|color] to <c>
    if (isWord(t[0], 'background')) {
      const toIdx = findTopLevelWord(t, 'to', 1);
      if (toIdx !== -1) {
        return {
          type: 'GraphicsStatement',
          command: 'background',
          args: [this.parseColorExpr(t.slice(toIdx + 1), lineNum)],
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    // set fill [colour|color] to <c>
    if (isWord(t[0], 'fill')) {
      const toIdx = findTopLevelWord(t, 'to', 1);
      if (toIdx !== -1) {
        return {
          type: 'GraphicsStatement',
          command: 'fill',
          args: [this.parseColorExpr(t.slice(toIdx + 1), lineNum)],
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    // set stroke|outline width to <n>  OR  set line width to <n>
    if ((isWord(t[0], 'stroke') || isWord(t[0], 'outline') || isWord(t[0], 'line')) && isWord(t[1], 'width')) {
      const toIdx = findTopLevelWord(t, 'to', 2);
      if (toIdx !== -1) {
        return {
          type: 'GraphicsStatement',
          command: 'strokeWidth',
          args: [this.parseExpression(t.slice(toIdx + 1), lineNum)],
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    // set stroke|outline [colour|color] to <c>
    if (isWord(t[0], 'stroke') || isWord(t[0], 'outline')) {
      const toIdx = findTopLevelWord(t, 'to', 1);
      if (toIdx !== -1) {
        return {
          type: 'GraphicsStatement',
          command: 'stroke',
          args: [this.parseColorExpr(t.slice(toIdx + 1), lineNum)],
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    return null;
  }

  tryParseMakeGraphics(toks, lineNum) {
    let t = toks.slice(1);
    if (isWord(t[0], 'the')) t = t.slice(1);

    // make the background <color>
    if (isWord(t[0], 'background')) {
      const rest = isWord(t[1], 'to') ? t.slice(2) : t.slice(1);
      if (rest.length === 0) {
        throw Diagnostics.graphicsError('Missing background colour.', 'Try: make the background "black"', lineNum, this.source);
      }
      return {
        type: 'GraphicsStatement',
        command: 'background',
        args: [this.parseColorExpr(rest, lineNum)],
        line: lineNum,
        column: toks[0].column
      };
    }

    // make canvas <w> by <h>
    if (isWord(t[0], 'canvas')) {
      const byIdx = findTopLevelWord(t, 'by', 1);
      if (byIdx !== -1) {
        return {
          type: 'GraphicsStatement',
          command: 'canvasSize',
          args: [this.parseExpression(t.slice(1, byIdx), lineNum), this.parseExpression(t.slice(byIdx + 1), lineNum)],
          line: lineNum,
          column: toks[0].column
        };
      }
    }

    return null;
  }

  parseCreativeStatement(toks, lineNum) {
    const headLower = toks[0].lower;

    // no fill / no stroke
    if (headLower === 'no') {
      if (isWord(toks[1], 'fill')) return { type: 'GraphicsStatement', command: 'noFill', args: [], line: lineNum, column: 1 };
      if (isWord(toks[1], 'stroke') || isWord(toks[1], 'outline')) return { type: 'GraphicsStatement', command: 'noStroke', args: [], line: lineNum, column: 1 };
    }

    // clear [the] canvas [with <color>]
    if (headLower === 'clear') {
      let t = toks.slice(1);
      if (isWord(t[0], 'the')) t = t.slice(1);
      if (isWord(t[0], 'canvas')) t = t.slice(1);
      if (t.length === 0) {
        return { type: 'GraphicsStatement', command: 'clear', args: [], line: lineNum, column: 1 };
      }
      if (isWord(t[0], 'with') && t.length > 1) {
        return { type: 'GraphicsStatement', command: 'background', args: [this.parseColorExpr(t.slice(1), lineNum)], line: lineNum, column: 1 };
      }
    }

    // move [by] <dx>, <dy>
    if (headLower === 'move') {
      const rest = isWord(toks[1], 'by') ? toks.slice(2) : toks.slice(1);
      const parts = splitTopLevelCommas(rest);
      if (parts.length !== 2) {
        throw Diagnostics.graphicsError('"move" needs x and y amounts separated by a comma.', 'Try: move by 50, 20', lineNum, this.source);
      }
      return {
        type: 'GraphicsStatement',
        command: 'translate',
        args: [this.parseExpression(parts[0], lineNum), this.parseExpression(parts[1], lineNum)],
        line: lineNum,
        column: 1
      };
    }

    // rotate [by] <deg> [degrees]
    if (headLower === 'rotate') {
      let rest = isWord(toks[1], 'by') ? toks.slice(2) : toks.slice(1);
      if (rest.length > 1 && (isWord(rest[rest.length - 1], 'degrees') || isWord(rest[rest.length - 1], 'degree'))) {
        rest = rest.slice(0, -1);
      }
      return {
        type: 'GraphicsStatement',
        command: 'rotate',
        args: [this.parseExpression(rest, lineNum)],
        line: lineNum,
        column: 1
      };
    }

    // scale [by] <sx> [, <sy>]
    if (headLower === 'scale') {
      const rest = isWord(toks[1], 'by') ? toks.slice(2) : toks.slice(1);
      const parts = splitTopLevelCommas(rest);
      if (parts.length === 1) {
        const s = this.parseExpression(parts[0], lineNum);
        return { type: 'GraphicsStatement', command: 'scale', args: [s, s], line: lineNum, column: 1 };
      }
      if (parts.length === 2) {
        return {
          type: 'GraphicsStatement',
          command: 'scale',
          args: [this.parseExpression(parts[0], lineNum), this.parseExpression(parts[1], lineNum)],
          line: lineNum,
          column: 1
        };
      }
    }

    if (headLower === 'reset' && isWord(toks[1], 'transform')) {
      return { type: 'GraphicsStatement', command: 'resetTransform', args: [], line: lineNum, column: 1 };
    }
    if (headLower === 'restore' && isWord(toks[1], 'canvas')) {
      return { type: 'GraphicsStatement', command: 'restore', args: [], line: lineNum, column: 1 };
    }

    // draw ...
    if (headLower === 'draw') {
      return this.parseDrawCommand(toks.slice(1), lineNum);
    }

    // every frame ... end
    if (headLower === 'every' && isWord(toks[1], 'frame')) {
      const body = this.parseBlock({ kind: 'event', label: 'every frame', openLine: lineNum });
      return { type: 'EventHandlerStatement', event: 'frame', key: null, body, line: lineNum, column: 1 };
    }

    // on frame / on click / on key <k> / on pointer move
    if (headLower === 'on') {
      if (isWord(toks[1], 'frame')) {
        const body = this.parseBlock({ kind: 'event', label: 'on frame', openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'frame', key: null, body, line: lineNum, column: 1 };
      }
      if (isWord(toks[1], 'click')) {
        const body = this.parseBlock({ kind: 'event', label: 'on click', openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'click', key: null, body, line: lineNum, column: 1 };
      }
      if (isWord(toks[1], 'pointer') && isWord(toks[2], 'move')) {
        const body = this.parseBlock({ kind: 'event', label: 'on pointer move', openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'pointermove', key: null, body, line: lineNum, column: 1 };
      }
      if (isWord(toks[1], 'key')) {
        const keySpec = toks[2] ? (toks[2].type === TokenType.STRING ? toks[2].value : toks[2].value) : null;
        const body = this.parseBlock({ kind: 'event', label: 'on key', openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'key', key: keySpec, body, line: lineNum, column: 1 };
      }
    }

    // when ...
    if (headLower === 'when') {
      let t = toks.slice(1);
      if (isWord(t[0], 'the')) t = t.slice(1);

      if (isWord(t[0], 'canvas') && isWord(t[1], 'is') && isWord(t[2], 'clicked')) {
        const body = this.parseBlock({ kind: 'event', label: 'when canvas is clicked', openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'click', key: null, body, line: lineNum, column: 1 };
      }
      if (isWord(t[0], 'pointer') && (isWord(t[1], 'moves') || isWord(t[1], 'move'))) {
        const body = this.parseBlock({ kind: 'event', label: 'when pointer moves', openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'pointermove', key: null, body, line: lineNum, column: 1 };
      }
      if (isWord(t[0], 'any') && isWord(t[1], 'key')) {
        const body = this.parseBlock({ kind: 'event', label: 'when any key is pressed', openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'key', key: null, body, line: lineNum, column: 1 };
      }
      if (isWord(t[0], 'key') && t.length >= 2) {
        const keyName = t[1].value;
        const body = this.parseBlock({ kind: 'event', label: `when key ${keyName} is pressed`, openLine: lineNum });
        return { type: 'EventHandlerStatement', event: 'key', key: keyName, body, line: lineNum, column: 1 };
      }
    }

    // wait <seconds> [seconds|second]
    if (headLower === 'wait') {
      let rest = toks.slice(1);
      if (rest.length > 1 && (isWord(rest[rest.length - 1], 'seconds') || isWord(rest[rest.length - 1], 'second'))) {
        rest = rest.slice(0, -1);
      }
      if (rest.length === 0) {
        throw Diagnostics.ambiguousOrUnsupported(lineNum, 1, this.source, '"wait" needs a number of seconds.', 'Try: wait 0.5 seconds');
      }
      return {
        type: 'WaitStatement',
        seconds: this.parseExpression(rest, lineNum),
        line: lineNum,
        column: 1
      };
    }

    throw Diagnostics.ambiguousOrUnsupported(
      lineNum,
      toks[0].column,
      this.source,
      `Could not understand "${toks[0].value}" instruction.`,
      'Check the Creative Graphics reference for valid drawing and event syntax.'
    );
  }

  parseDrawCommand(t, lineNum) {
    if (t.length > 0 && (isWord(t[0], 'a') || isWord(t[0], 'an') || isWord(t[0], 'the'))) {
      t = t.slice(1);
    }
    if (t.length === 0) {
      throw Diagnostics.graphicsError('What would you like to draw?', 'Try: draw a circle at 200, 200 with radius 40', lineNum, this.source);
    }
    const shape = t[0].type === TokenType.WORD ? t[0].lower : '';

    // draw [a] circle at <x>, <y> with radius <r>
    if (shape === 'circle') {
      const atIdx = findTopLevelWord(t, 'at', 1);
      const withIdx = findTopLevelWord(t, 'with', atIdx + 1);
      if (atIdx === -1 || withIdx === -1) {
        throw Diagnostics.graphicsError('Invalid circle command.', 'Try: draw a circle at 100, 100 with radius 40', lineNum, this.source);
      }
      const coords = splitTopLevelCommas(t.slice(atIdx + 1, withIdx));
      if (coords.length !== 2) {
        throw Diagnostics.graphicsError('Circle position needs x and y separated by a comma.', 'Try: draw a circle at 100, 100 with radius 40', lineNum, this.source);
      }
      let radToks = t.slice(withIdx + 1);
      if (isWord(radToks[0], 'radius')) radToks = radToks.slice(1);
      return {
        type: 'GraphicsStatement',
        command: 'circle',
        args: [this.parseExpression(coords[0], lineNum), this.parseExpression(coords[1], lineNum), this.parseExpression(radToks, lineNum)],
        line: lineNum,
        column: 1
      };
    }

    // draw [a] rectangle|rect at <x>, <y> with width <w> and height <h>
    if (shape === 'rectangle' || shape === 'rect') {
      const atIdx = findTopLevelWord(t, 'at', 1);
      const withIdx = findTopLevelWord(t, 'with', atIdx + 1);
      const andIdx = findTopLevelWord(t, 'and', withIdx + 1);
      if (atIdx === -1 || withIdx === -1 || andIdx === -1) {
        throw Diagnostics.graphicsError('Invalid rectangle command.', 'Try: draw a rectangle at 50, 50 with width 120 and height 80', lineNum, this.source);
      }
      const coords = splitTopLevelCommas(t.slice(atIdx + 1, withIdx));
      if (coords.length !== 2) {
        throw Diagnostics.graphicsError('Rectangle position needs x and y separated by a comma.', 'Try: draw a rectangle at 50, 50 with width 120 and height 80', lineNum, this.source);
      }
      let wToks = t.slice(withIdx + 1, andIdx);
      if (isWord(wToks[0], 'width')) wToks = wToks.slice(1);
      let hToks = t.slice(andIdx + 1);
      if (isWord(hToks[0], 'height')) hToks = hToks.slice(1);
      return {
        type: 'GraphicsStatement',
        command: 'rect',
        args: [
          this.parseExpression(coords[0], lineNum),
          this.parseExpression(coords[1], lineNum),
          this.parseExpression(wToks, lineNum),
          this.parseExpression(hToks, lineNum)
        ],
        line: lineNum,
        column: 1
      };
    }

    // draw [a] square at <x>, <y> with size <s>
    if (shape === 'square') {
      const atIdx = findTopLevelWord(t, 'at', 1);
      const withIdx = findTopLevelWord(t, 'with', atIdx + 1);
      if (atIdx === -1 || withIdx === -1) {
        throw Diagnostics.graphicsError('Invalid square command.', 'Try: draw a square at 50, 50 with size 80', lineNum, this.source);
      }
      const coords = splitTopLevelCommas(t.slice(atIdx + 1, withIdx));
      if (coords.length !== 2) {
        throw Diagnostics.graphicsError('Square position needs x and y separated by a comma.', 'Try: draw a square at 50, 50 with size 80', lineNum, this.source);
      }
      let sToks = t.slice(withIdx + 1);
      if (isWord(sToks[0], 'size')) sToks = sToks.slice(1);
      const sizeExpr = this.parseExpression(sToks, lineNum);
      return {
        type: 'GraphicsStatement',
        command: 'rect',
        args: [this.parseExpression(coords[0], lineNum), this.parseExpression(coords[1], lineNum), sizeExpr, sizeExpr],
        line: lineNum,
        column: 1
      };
    }

    // draw [a] line from <x1>, <y1> to <x2>, <y2>
    if (shape === 'line') {
      const fromIdx = findTopLevelWord(t, 'from', 1);
      const toIdx = findTopLevelWord(t, 'to', fromIdx + 1);
      if (fromIdx === -1 || toIdx === -1) {
        throw Diagnostics.graphicsError('Invalid line command.', 'Try: draw a line from 20, 20 to 200, 150', lineNum, this.source);
      }
      const p1 = splitTopLevelCommas(t.slice(fromIdx + 1, toIdx));
      const p2 = splitTopLevelCommas(t.slice(toIdx + 1));
      if (p1.length !== 2 || p2.length !== 2) {
        throw Diagnostics.graphicsError('Line coordinates need x and y separated by commas.', 'Try: draw a line from 20, 20 to 200, 150', lineNum, this.source);
      }
      return {
        type: 'GraphicsStatement',
        command: 'line',
        args: [
          this.parseExpression(p1[0], lineNum),
          this.parseExpression(p1[1], lineNum),
          this.parseExpression(p2[0], lineNum),
          this.parseExpression(p2[1], lineNum)
        ],
        line: lineNum,
        column: 1
      };
    }

    // draw [a] polygon with <points>
    if (shape === 'polygon') {
      const withIdx = findTopLevelWord(t, 'with', 1);
      if (withIdx === -1) {
        throw Diagnostics.graphicsError('Invalid polygon command.', 'Try: draw a polygon with [[100, 50], [150, 150], [50, 150]]', lineNum, this.source);
      }
      return {
        type: 'GraphicsStatement',
        command: 'polygon',
        args: [this.parseExpression(t.slice(withIdx + 1), lineNum)],
        line: lineNum,
        column: 1
      };
    }

    // draw text <str> at <x>, <y> [with size <s>]
    if (shape === 'text') {
      const atIdx = findTopLevelWord(t, 'at', 1);
      if (atIdx === -1) {
        throw Diagnostics.graphicsError('Invalid text drawing command.', 'Try: draw text "Hello" at 100, 100', lineNum, this.source);
      }
      const withIdx = findTopLevelWord(t, 'with', atIdx + 1);
      const coordToks = withIdx !== -1 ? t.slice(atIdx + 1, withIdx) : t.slice(atIdx + 1);
      const coords = splitTopLevelCommas(coordToks);
      if (coords.length !== 2) {
        throw Diagnostics.graphicsError('Text position needs x and y separated by a comma.', 'Try: draw text "Hello" at 100, 100', lineNum, this.source);
      }
      const args = [
        this.parseExpression(t.slice(1, atIdx), lineNum),
        this.parseExpression(coords[0], lineNum),
        this.parseExpression(coords[1], lineNum)
      ];
      if (withIdx !== -1) {
        let sizeToks = t.slice(withIdx + 1);
        if (isWord(sizeToks[0], 'size')) sizeToks = sizeToks.slice(1);
        args.push(this.parseExpression(sizeToks, lineNum));
      }
      return {
        type: 'GraphicsStatement',
        command: 'text',
        args,
        line: lineNum,
        column: 1
      };
    }

    throw Diagnostics.graphicsError(`Unknown shape "${t[0].value}".`, 'Supported shapes: circle, rectangle, square, line, polygon, text.', lineNum, this.source);
  }

  parseColorExpr(toks, lineNum) {
    if (toks.length === 1 && toks[0].type === TokenType.WORD && NAMED_COLORS.has(toks[0].lower)) {
      return {
        type: 'ColorLiteralOrVar',
        name: toks[0].value,
        colorValue: toks[0].lower,
        line: lineNum,
        column: toks[0].column
      };
    }
    return this.parseExpression(toks, lineNum);
  }

  parseExpressionList(toks, lineNum) {
    const parts = splitTopLevelCommas(toks);
    return parts.map(p => this.parseExpression(p, lineNum));
  }

  parseExpression(toks, lineNum) {
    if (!toks || toks.length === 0) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, 1, this.source, 'Expected a value or expression here, but found nothing.', 'Provide a number, text in quotes, variable name, or calculation.');
    }
    const ep = new ExprParser(toks, lineNum, this.source);
    const expr = ep.parseOr();
    if (!ep.isAtEnd()) {
      const extra = ep.peek();
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        extra.column,
        this.source,
        `Unexpected "${extra.raw}" inside expression.`,
        'Check for missing operators (like +, -, plus, times) or extra words.',
        'Spelling & Syntax'
      );
    }
    return expr;
  }

  parseCallTokens(toks, lineNum) {
    // call <fn> [with <arg1>, <arg2> | with <arg1> and <arg2>]
    if (toks.length < 2 || toks[1].type !== TokenType.WORD) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[0].column, this.source, 'Expected a function name after "call".', 'Try: call square with 5');
    }
    const fnName = toks[1].value;
    if (toks.length === 2) {
      return { type: 'CallExpression', callee: fnName, args: [], line: lineNum, column: toks[0].column };
    }
    if (toks[2].type === TokenType.LPAREN) {
      return this.parseExpression(toks.slice(1), lineNum);
    }
    if (!isWord(toks[2], 'with')) {
      throw Diagnostics.ambiguousOrUnsupported(lineNum, toks[2].column, this.source, 'Expected "with" or "(...)" after function name.', `Try: call ${fnName} with 5`);
    }
    const argToks = toks.slice(3);
    const args = argToks.length === 0 ? [] : splitTopLevelCommasOrAnd(argToks).map(p => this.parseExpression(p, lineNum));
    return { type: 'CallExpression', callee: fnName, args, line: lineNum, column: toks[0].column };
  }

  assertValidVarName(tok, lineNum) {
    if (RESERVED_WORDS.has(tok.lower)) {
      throw Diagnostics.ambiguousOrUnsupported(
        lineNum,
        tok.column,
        this.source,
        `"${tok.value}" is a reserved Velvet word and cannot be used as a variable or function name.`,
        'Choose a descriptive name like "score", "player_name", or "total".',
        'Spelling & Syntax'
      );
    }
  }
}

class ExprParser {
  constructor(tokens, lineNum, source) {
    this.tokens = tokens;
    this.lineNum = lineNum;
    this.source = source;
    this.pos = 0;
  }

  isAtEnd() {
    return this.pos >= this.tokens.length;
  }

  peek(offset = 0) {
    return this.tokens[this.pos + offset] || null;
  }

  advance() {
    return this.tokens[this.pos++];
  }

  matchWord(word) {
    const t = this.peek();
    if (t && t.type === TokenType.WORD && t.lower === word) {
      this.pos++;
      return true;
    }
    return false;
  }

  matchWords(...words) {
    for (let i = 0; i < words.length; i++) {
      const t = this.peek(i);
      if (!t || t.type !== TokenType.WORD || t.lower !== words[i]) return false;
    }
    this.pos += words.length;
    return true;
  }

  parseOr() {
    let left = this.parseAnd();
    while (this.matchWord('or')) {
      const right = this.parseAnd();
      left = { type: 'LogicalExpression', operator: 'or', left, right, line: this.lineNum };
    }
    return left;
  }

  parseAnd() {
    let left = this.parseNot();
    while (this.matchWord('and')) {
      const right = this.parseNot();
      left = { type: 'LogicalExpression', operator: 'and', left, right, line: this.lineNum };
    }
    return left;
  }

  parseNot() {
    if (this.matchWord('not')) {
      return { type: 'UnaryExpression', operator: 'not', operand: this.parseNot(), line: this.lineNum };
    }
    return this.parseComparison();
  }

  parseComparison() {
    let left = this.parseAddSub();
    while (!this.isAtEnd()) {
      const op = this.matchComparisonOp();
      if (!op) break;
      const right = this.parseAddSub();
      left = { type: 'BinaryExpression', operator: op, left, right, line: this.lineNum };
    }
    return left;
  }

  matchComparisonOp() {
    const t = this.peek();
    if (!t) return null;
    if (t.type === TokenType.OP && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
      this.pos++;
      return t.value;
    }
    if (t.type === TokenType.OP && t.value === '=') {
      this.pos++;
      return '==';
    }

    // Multi-word English comparisons (longest match first)
    if (
      this.matchWords('is', 'greater', 'than', 'or', 'equal', 'to') ||
      this.matchWords('is', 'more', 'than', 'or', 'equal', 'to') ||
      this.matchWords('is', 'at', 'least')
    ) return '>=';

    if (
      this.matchWords('is', 'less', 'than', 'or', 'equal', 'to') ||
      this.matchWords('is', 'smaller', 'than', 'or', 'equal', 'to') ||
      this.matchWords('is', 'at', 'most')
    ) return '<=';

    if (
      this.matchWords('is', 'not', 'equal', 'to') ||
      this.matchWords('does', 'not', 'equal')
    ) return '!=';

    if (this.matchWords('is', 'equal', 'to')) return '==';
    if (this.matchWords('is', 'greater', 'than') || this.matchWords('is', 'more', 'than') || this.matchWords('is', 'bigger', 'than')) return '>';
    if (this.matchWords('is', 'less', 'than') || this.matchWords('is', 'smaller', 'than')) return '<';
    if (this.matchWords('is', 'not')) return '!=';
    if (this.matchWords('is', 'in')) return 'in';
    if (this.matchWord('equals')) return '==';
    if (this.matchWord('contains')) return 'contains';
    if (this.matchWord('is')) return '==';
    return null;
  }

  parseAddSub() {
    let left = this.parseMulDiv();
    while (!this.isAtEnd()) {
      const t = this.peek();
      let op = null;
      if (t.type === TokenType.OP && (t.value === '+' || t.value === '-')) {
        op = t.value;
        this.pos++;
      } else if (this.matchWord('plus')) {
        op = '+';
      } else if (this.matchWord('minus')) {
        op = '-';
      }
      if (!op) break;
      const right = this.parseMulDiv();
      left = { type: 'BinaryExpression', operator: op, left, right, line: this.lineNum };
    }
    return left;
  }

  parseMulDiv() {
    let left = this.parseUnary();
    while (!this.isAtEnd()) {
      const t = this.peek();
      let op = null;
      if (t.type === TokenType.OP && (t.value === '*' || t.value === '/' || t.value === '%')) {
        op = t.value;
        this.pos++;
      } else if (this.matchWords('multiplied', 'by') || this.matchWord('times')) {
        op = '*';
      } else if (this.matchWords('divided', 'by') || this.matchWord('over')) {
        op = '/';
      } else if (this.matchWord('modulo') || this.matchWord('mod')) {
        op = '%';
      }
      if (!op) break;
      const right = this.parseUnary();
      left = { type: 'BinaryExpression', operator: op, left, right, line: this.lineNum };
    }
    return left;
  }

  parseUnary() {
    const t = this.peek();
    if (t && t.type === TokenType.OP && (t.value === '-' || t.value === '+')) {
      this.pos++;
      return {
        type: 'UnaryExpression',
        operator: t.value,
        operand: this.parseUnary(),
        line: this.lineNum
      };
    }
    return this.parsePower();
  }

  parsePower() {
    const base = this.parsePostfix();
    const t = this.peek();
    if (
      (t && t.type === TokenType.OP && t.value === '^') ||
      this.matchWords('to', 'the', 'power', 'of') ||
      this.matchWords('raised', 'to')
    ) {
      if (t && t.type === TokenType.OP && t.value === '^') this.pos++;
      const exp = this.parseUnary();
      return { type: 'BinaryExpression', operator: '^', left: base, right: exp, line: this.lineNum };
    }
    return base;
  }

  parsePostfix() {
    let expr = this.parsePrimary();
    while (!this.isAtEnd()) {
      const t = this.peek();
      if (t.type === TokenType.LPAREN) {
        if (expr.type !== 'Identifier') {
          throw Diagnostics.ambiguousOrUnsupported(this.lineNum, t.column, this.source, 'Only a function name can be called with parentheses.', 'Write the function name followed by (...), like square(5).');
        }
        this.pos++; // consume (
        const args = [];
        if (this.peek()?.type !== TokenType.RPAREN) {
          while (!this.isAtEnd()) {
            args.push(this.parseOr());
            if (this.peek()?.type === TokenType.COMMA) {
              this.pos++;
            } else {
              break;
            }
          }
        }
        if (this.peek()?.type !== TokenType.RPAREN) {
          throw Diagnostics.ambiguousOrUnsupported(this.lineNum, t.column, this.source, `Missing closing ")" in call to "${expr.name}".`, `Add a closing ")" after the arguments to ${expr.name}.`);
        }
        this.pos++; // consume )
        expr = { type: 'CallExpression', callee: expr.name, args, line: this.lineNum, column: expr.column };
      } else if (t.type === TokenType.LBRACKET) {
        this.pos++; // consume [
        const index = this.parseOr();
        if (this.peek()?.type !== TokenType.RBRACKET) {
          throw Diagnostics.ambiguousOrUnsupported(this.lineNum, t.column, this.source, 'Missing closing "]" for list position.', 'Add "]" after the position number, like fruits[1].');
        }
        this.pos++; // consume ]
        expr = { type: 'IndexExpression', target: expr, index, line: this.lineNum, column: t.column };
      } else {
        break;
      }
    }
    return expr;
  }

  parsePrimary() {
    if (this.isAtEnd()) {
      throw Diagnostics.ambiguousOrUnsupported(this.lineNum, 1, this.source, 'Incomplete expression — expected a value here.', 'Add a number, quoted text, or variable name.');
    }

    const t = this.peek();

    // Literals
    if (t.type === TokenType.NUMBER) {
      this.pos++;
      return { type: 'Literal', value: t.value, dataType: 'number', line: this.lineNum, column: t.column };
    }
    if (t.type === TokenType.STRING) {
      this.pos++;
      return { type: 'Literal', value: t.value, dataType: 'string', line: this.lineNum, column: t.column };
    }
    if (t.type === TokenType.WORD && (t.lower === 'true' || t.lower === 'yes')) {
      this.pos++;
      return { type: 'Literal', value: true, dataType: 'boolean', line: this.lineNum, column: t.column };
    }
    if (t.type === TokenType.WORD && (t.lower === 'false' || t.lower === 'no')) {
      this.pos++;
      return { type: 'Literal', value: false, dataType: 'boolean', line: this.lineNum, column: t.column };
    }
    if (t.type === TokenType.WORD && (t.lower === 'nothing' || t.lower === 'null' || t.lower === 'empty')) {
      this.pos++;
      return { type: 'Literal', value: null, dataType: 'nothing', line: this.lineNum, column: t.column };
    }

    // Parenthesized expression
    if (t.type === TokenType.LPAREN) {
      this.pos++;
      const inner = this.parseOr();
      if (this.peek()?.type !== TokenType.RPAREN) {
        throw Diagnostics.ambiguousOrUnsupported(this.lineNum, t.column, this.source, 'Missing closing ")".', 'Match every "(" with a closing ")".');
      }
      this.pos++;
      return inner;
    }

    // List literal [a, b, c]
    if (t.type === TokenType.LBRACKET) {
      this.pos++;
      const elements = [];
      if (this.peek()?.type !== TokenType.RBRACKET) {
        while (!this.isAtEnd()) {
          elements.push(this.parseOr());
          if (this.peek()?.type === TokenType.COMMA) {
            this.pos++;
            if (this.peek()?.type === TokenType.RBRACKET) break; // trailing comma tolerance
          } else {
            break;
          }
        }
      }
      if (this.peek()?.type !== TokenType.RBRACKET) {
        throw Diagnostics.ambiguousOrUnsupported(this.lineNum, t.column, this.source, 'Missing closing "]" on list.', 'Close your list with "]".');
      }
      this.pos++;
      return { type: 'ListLiteral', elements, line: this.lineNum, column: t.column };
    }

    // Optional leading "the" inside English expressions like `the length of fruits` or `the first item of fruits`
    if (t.type === TokenType.WORD && t.lower === 'the') {
      const next = this.peek(1);
      if (next && next.type === TokenType.WORD && ['length', 'size', 'first', 'last', 'item', 'remainder'].includes(next.lower)) {
        this.pos++;
        return this.parsePrimary();
      }
    }

    // `length of <expr>` / `size of <expr>`
    if ((this.matchWords('length', 'of') || this.matchWords('size', 'of'))) {
      const target = this.parsePostfix();
      return { type: 'CallExpression', callee: 'length', args: [target], line: this.lineNum, column: t.column };
    }

    // `first item of <expr>` / `last item of <expr>`
    if (this.matchWords('first', 'item', 'of') || this.matchWords('first', 'of')) {
      const target = this.parsePostfix();
      return { type: 'IndexExpression', target, index: { type: 'Literal', value: 1, dataType: 'number', line: this.lineNum }, line: this.lineNum, column: t.column };
    }
    if (this.matchWords('last', 'item', 'of') || this.matchWords('last', 'of')) {
      const target = this.parsePostfix();
      return {
        type: 'IndexExpression',
        target,
        index: { type: 'CallExpression', callee: 'length', args: [target], line: this.lineNum, column: t.column },
        line: this.lineNum,
        column: t.column
      };
    }

    // `item <expr> of <primary>`
    if (this.matchWord('item')) {
      const ofPos = findTopLevelWord(this.tokens, 'of', this.pos);
      if (ofPos === -1) {
        throw Diagnostics.ambiguousOrUnsupported(this.lineNum, t.column, this.source, '"item" needs "of <list>".', 'Try: item 1 of fruits');
      }
      const indexToks = this.tokens.slice(this.pos, ofPos);
      this.pos = ofPos + 1;
      const indexExpr = new ExprParser(indexToks, this.lineNum, this.source).parseOr();
      const target = this.parsePostfix();
      return { type: 'IndexExpression', target, index: indexExpr, line: this.lineNum, column: t.column };
    }

    // `random [number] from <min> to <max>` or `random [number] between <min> and <max>`
    if (t.type === TokenType.WORD && t.lower === 'random' && (isWord(this.peek(1), 'number') || isWord(this.peek(1), 'from') || isWord(this.peek(1), 'between'))) {
      this.pos++;
      this.matchWord('number');
      if (this.matchWord('from')) {
        const toPos = findTopLevelWord(this.tokens, 'to', this.pos);
        if (toPos !== -1) {
          const minToks = this.tokens.slice(this.pos, toPos);
          this.pos = toPos + 1;
          const minExpr = new ExprParser(minToks, this.lineNum, this.source).parseAddSub();
          const maxExpr = this.parseAddSub();
          return { type: 'CallExpression', callee: 'random_number', args: [minExpr, maxExpr], line: this.lineNum, column: t.column };
        }
      } else if (this.matchWord('between')) {
        const andPos = findTopLevelWord(this.tokens, 'and', this.pos);
        if (andPos !== -1) {
          const minToks = this.tokens.slice(this.pos, andPos);
          this.pos = andPos + 1;
          const minExpr = new ExprParser(minToks, this.lineNum, this.source).parseAddSub();
          const maxExpr = this.parseAddSub();
          return { type: 'CallExpression', callee: 'random_number', args: [minExpr, maxExpr], line: this.lineNum, column: t.column };
        }
      }
    }

    // `call <fn> [with <args>]` inside expression
    if (this.matchWord('call')) {
      const fnTok = this.peek();
      if (!fnTok || fnTok.type !== TokenType.WORD) {
        throw Diagnostics.ambiguousOrUnsupported(this.lineNum, t.column, this.source, 'Expected function name after "call".', 'Try: call square with 5');
      }
      this.pos++;
      const args = [];
      if (this.matchWord('with')) {
        while (!this.isAtEnd()) {
          args.push(this.parseAddSub());
          if (this.peek()?.type === TokenType.COMMA || isWord(this.peek(), 'and')) {
            this.pos++;
          } else {
            break;
          }
        }
      }
      return { type: 'CallExpression', callee: fnTok.value, args, line: this.lineNum, column: t.column };
    }

    // Identifier
    if (t.type === TokenType.WORD) {
      this.pos++;
      return { type: 'Identifier', name: t.value, line: this.lineNum, column: t.column };
    }

    throw Diagnostics.ambiguousOrUnsupported(
      this.lineNum,
      t.column,
      this.source,
      `Unexpected "${t.raw}" where a value was expected.`,
      'Check for extra symbols or missing quotes around text.',
      'Spelling & Syntax'
    );
  }
}

function isWord(tok, lower) {
  return Boolean(tok && tok.type === TokenType.WORD && tok.lower === lower);
}

function isGraphicsShow(toks) {
  return toks.length >= 2 && (isWord(toks[1], 'canvas') || isWord(toks[1], 'grid'));
}

function findTopLevelWord(tokens, word, startIndex = 0) {
  let paren = 0;
  let bracket = 0;
  for (let i = startIndex; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === TokenType.LPAREN) paren++;
    else if (t.type === TokenType.RPAREN && paren > 0) paren--;
    else if (t.type === TokenType.LBRACKET) bracket++;
    else if (t.type === TokenType.RBRACKET && bracket > 0) bracket--;
    else if (paren === 0 && bracket === 0 && isWord(t, word)) return i;
  }
  return -1;
}

function findLastTopLevelWord(tokens, word, startIndex = 0) {
  let paren = 0;
  let bracket = 0;
  let found = -1;
  for (let i = startIndex; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === TokenType.LPAREN) paren++;
    else if (t.type === TokenType.RPAREN && paren > 0) paren--;
    else if (t.type === TokenType.LBRACKET) bracket++;
    else if (t.type === TokenType.RBRACKET && bracket > 0) bracket--;
    else if (paren === 0 && bracket === 0 && isWord(t, word)) found = i;
  }
  return found;
}

function splitTopLevelCommas(tokens) {
  const parts = [];
  let current = [];
  let paren = 0;
  let bracket = 0;
  for (const t of tokens) {
    if (t.type === TokenType.LPAREN) paren++;
    else if (t.type === TokenType.RPAREN && paren > 0) paren--;
    else if (t.type === TokenType.LBRACKET) bracket++;
    else if (t.type === TokenType.RBRACKET && bracket > 0) bracket--;
    if (paren === 0 && bracket === 0 && t.type === TokenType.COMMA) {
      parts.push(current);
      current = [];
    } else {
      current.push(t);
    }
  }
  if (current.length > 0 || parts.length > 0) parts.push(current);
  return parts;
}

function splitTopLevelCommasOrAnd(tokens) {
  const parts = [];
  let current = [];
  let paren = 0;
  let bracket = 0;
  for (const t of tokens) {
    if (t.type === TokenType.LPAREN) paren++;
    else if (t.type === TokenType.RPAREN && paren > 0) paren--;
    else if (t.type === TokenType.LBRACKET) bracket++;
    else if (t.type === TokenType.RBRACKET && bracket > 0) bracket--;
    if (paren === 0 && bracket === 0 && (t.type === TokenType.COMMA || isWord(t, 'and'))) {
      if (current.length > 0) parts.push(current);
      current = [];
    } else {
      current.push(t);
    }
  }
  if (current.length > 0) parts.push(current);
  return parts;
}
