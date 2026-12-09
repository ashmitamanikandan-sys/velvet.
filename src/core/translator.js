import { parse } from './parser.js';
import { validateAST } from './validator.js';

/**
 * AST-based Translator for Velvet -> Python and Velvet -> JavaScript.
 * Operates strictly on the parsed AST, never naive string replacement.
 */
export function translateVelvet(source, targetLanguage = 'python') {
  const ast = parse(source);
  validateAST(ast, source);

  if (targetLanguage === 'python') {
    return translateToPython(ast);
  }
  if (targetLanguage === 'javascript' || targetLanguage === 'js') {
    return translateToJavaScript(ast);
  }
  throw new Error(`Unsupported translation target: ${targetLanguage}`);
}

const PY_STDLIB_MAP = {
  abs: args => `abs(${args[0]})`,
  round: args => `round(${args[0]})`,
  floor: args => `math.floor(${args[0]})`,
  ceil: args => `math.ceil(${args[0]})`,
  sqrt: args => `math.sqrt(${args[0]})`,
  pow: args => `(${args[0]} ** ${args[1]})`,
  min: args => `min(${args.join(', ')})`,
  max: args => `max(${args.join(', ')})`,
  clamp: args => `max(${args[1]}, min(${args[0]}, ${args[2]}))`,
  sin: args => `math.sin(math.radians(${args[0]}))`,
  cos: args => `math.cos(math.radians(${args[0]}))`,
  tan: args => `math.tan(math.radians(${args[0]}))`,
  atan2: args => `math.degrees(math.atan2(${args[0]}, ${args[1]}))`,
  pi: () => `math.pi`,
  random_number: args => `random.randint(int(${args[0]}), int(${args[1]}))`,
  random_decimal: () => `round(random.random(), 4)`,
  random_choice: args => `random.choice(${args[0]})`,
  uppercase: args => `str(${args[0]}).upper()`,
  lowercase: args => `str(${args[0]}).lower()`,
  trim: args => `str(${args[0]}).strip()`,
  length: args => `len(${args[0]})`,
  contains: args => `(${args[1]} in ${args[0]})`,
  replace_text: args => `str(${args[0]}).replace(str(${args[1]}), str(${args[2]}))`,
  split: args => `str(${args[0]}).split(str(${args[1]}))`,
  join: args => `str(${args[1]}).join(str(_x) for _x in ${args[0]})`,
  starts_with: args => `str(${args[0]}).startswith(str(${args[1]}))`,
  ends_with: args => `str(${args[0]}).endswith(str(${args[1]}))`,
  to_text: args => `_velvet_str(${args[0]})`,
  to_number: args => `float(${args[0]}) if "." in str(${args[0]}) else int(${args[0]})`,
  sorted: args => `sorted(${args[0]})`,
  reversed: args => `list(reversed(${args[0]}))`,
  range_list: args => `list(range(int(${args[0]}), int(${args[1]}) + 1))`,
  sum_list: args => `sum(${args[0]})`,
  index_of: args => `(${args[0]}.index(${args[1]}) + 1 if ${args[1]} in ${args[0]} else 0)`,
  current_year: () => `datetime.datetime.now().year`,
  current_month: () => `datetime.datetime.now().month`,
  current_day: () => `datetime.datetime.now().day`,
  current_hour: () => `datetime.datetime.now().hour`,
  current_minute: () => `datetime.datetime.now().minute`,
  current_second: () => `datetime.datetime.now().second`,
  timestamp_ms: () => `int(time.time() * 1000)`
};

const JS_STDLIB_MAP = {
  abs: args => `Math.abs(${args[0]})`,
  round: args => `Math.round(${args[0]})`,
  floor: args => `Math.floor(${args[0]})`,
  ceil: args => `Math.ceil(${args[0]})`,
  sqrt: args => `Math.sqrt(${args[0]})`,
  pow: args => `Math.pow(${args[0]}, ${args[1]})`,
  min: args => `Math.min(...[${args.join(', ')}].flat())`,
  max: args => `Math.max(...[${args.join(', ')}].flat())`,
  clamp: args => `Math.min(Math.max(${args[0]}, ${args[1]}), ${args[2]})`,
  sin: args => `Math.sin((${args[0]} * Math.PI) / 180)`,
  cos: args => `Math.cos((${args[0]} * Math.PI) / 180)`,
  tan: args => `Math.tan((${args[0]} * Math.PI) / 180)`,
  atan2: args => `(Math.atan2(${args[0]}, ${args[1]}) * 180) / Math.PI`,
  pi: () => `Math.PI`,
  random_number: args => `(Math.floor(Math.random() * (${args[1]} - ${args[0]} + 1)) + ${args[0]})`,
  random_decimal: () => `Number(Math.random().toFixed(4))`,
  random_choice: args => `${args[0]}[Math.floor(Math.random() * ${args[0]}.length)]`,
  uppercase: args => `String(${args[0]}).toUpperCase()`,
  lowercase: args => `String(${args[0]}).toLowerCase()`,
  trim: args => `String(${args[0]}).trim()`,
  length: args => `${args[0]}.length`,
  contains: args => `${args[0]}.includes(${args[1]})`,
  replace_text: args => `String(${args[0]}).split(String(${args[1]})).join(String(${args[2]}))`,
  split: args => `String(${args[0]}).split(String(${args[1]}))`,
  join: args => `${args[0]}.join(String(${args[1]}))`,
  starts_with: args => `String(${args[0]}).startsWith(String(${args[1]}))`,
  ends_with: args => `String(${args[0]}).endsWith(String(${args[1]}))`,
  to_text: args => `_velvetStr(${args[0]})`,
  to_number: args => `Number(${args[0]})`,
  sorted: args => `[...${args[0]}].sort((a, b) => (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b))))`,
  reversed: args => `[...${args[0]}].reverse()`,
  range_list: args => `Array.from({ length: Math.abs(${args[1]} - ${args[0]}) + 1 }, (_, i) => ${args[0]} <= ${args[1]} ? ${args[0]} + i : ${args[0]} - i)`,
  sum_list: args => `${args[0]}.reduce((a, b) => a + b, 0)`,
  index_of: args => `(${args[0]}.indexOf(${args[1]}) + 1)`,
  current_year: () => `new Date().getFullYear()`,
  current_month: () => `(new Date().getMonth() + 1)`,
  current_day: () => `new Date().getDate()`,
  current_hour: () => `new Date().getHours()`,
  current_minute: () => `new Date().getMinutes()`,
  current_second: () => `new Date().getSeconds()`,
  timestamp_ms: () => `Date.now()`
};

function translateToPython(ast) {
  const ctx = {
    needsMath: false,
    needsRandom: false,
    needsDatetime: false,
    needsTime: false,
    needsStrHelper: false,
    needsAddHelper: false,
    needsItemHelper: false,
    needsCountHelper: false,
    unsupported: []
  };

  const declaredTopLevel = new Set();
  const userFunctions = new Set(ast.body.filter(s => s.type === 'FunctionDeclaration').map(s => s.name));

  function genBlock(stmts, indent, declared) {
    if (stmts.length === 0) return [`${'  '.repeat(indent)}pass`];
    const lines = [];
    for (const s of stmts) {
      lines.push(...genStmt(s, indent, declared));
    }
    return lines;
  }

  function genStmt(stmt, indent, declared) {
    const pad = '  '.repeat(indent);
    switch (stmt.type) {
      case 'PrintStatement': {
        if (stmt.expressions.length === 1) {
          return [`${pad}print(${genPrintArg(stmt.expressions[0])})`];
        }
        return [`${pad}print(${stmt.expressions.map(e => genPrintArg(e)).join(', ')})`];
      }
      case 'DeclareStatement':
      case 'LetStatement':
      case 'AssignStatement': {
        declared.add(stmt.name);
        return [`${pad}${stmt.name} = ${genExpr(stmt.value)}`];
      }
      case 'SetListItemStatement':
        return [`${pad}${stmt.listName}[int(${genExpr(stmt.index)}) - 1] = ${genExpr(stmt.value)}`];
      case 'AddToStatement':
        ctx.needsAddHelper = true;
        return [`${pad}${stmt.target} = _velvet_add(${stmt.target}, ${genExpr(stmt.value)})`];
      case 'AppendStatement':
        return [`${pad}${stmt.target}.append(${genExpr(stmt.value)})`];
      case 'CompoundUpdateStatement': {
        const opMap = { add: '+=', subtract: '-=', multiply: '*=', divide: '/=' };
        return [`${pad}${stmt.target} ${opMap[stmt.op]} ${genExpr(stmt.value)}`];
      }
      case 'RemoveListStatement':
        if (stmt.mode === 'index') {
          return [`${pad}${stmt.listName}.pop(int(${genExpr(stmt.expr)}) - 1)`];
        }
        return [`${pad}if ${genExpr(stmt.expr)} in ${stmt.listName}: ${stmt.listName}.remove(${genExpr(stmt.expr)})`];
      case 'AskStatement':
        declared.add(stmt.target);
        return [`${pad}${stmt.target} = input(${genExpr(stmt.prompt)} + " ")`];
      case 'IfStatement': {
        const out = [];
        stmt.branches.forEach((b, idx) => {
          const kw = idx === 0 ? 'if' : 'elif';
          out.push(`${pad}${kw} ${genExpr(b.condition)}:`);
          out.push(...genBlock(b.body, indent + 1, new Set(declared)));
        });
        if (stmt.elseBody) {
          out.push(`${pad}else:`);
          out.push(...genBlock(stmt.elseBody, indent + 1, new Set(declared)));
        }
        return out;
      }
      case 'RepeatTimesStatement':
        return [
          `${pad}for _ in range(int(${genExpr(stmt.count)})):`,
          ...genBlock(stmt.body, indent + 1, new Set(declared))
        ];
      case 'WhileStatement':
        return [
          `${pad}while ${genExpr(stmt.condition)}:`,
          ...genBlock(stmt.body, indent + 1, new Set(declared))
        ];
      case 'ForEachStatement': {
        const inner = new Set(declared);
        inner.add(stmt.variable);
        return [
          `${pad}for ${stmt.variable} in ${genExpr(stmt.iterable)}:`,
          ...genBlock(stmt.body, indent + 1, inner)
        ];
      }
      case 'CountRangeStatement': {
        ctx.needsCountHelper = true;
        const inner = new Set(declared);
        inner.add(stmt.variable);
        const stepArg = stmt.step ? `, ${genExpr(stmt.step)}` : '';
        return [
          `${pad}for ${stmt.variable} in _velvet_range(${genExpr(stmt.start)}, ${genExpr(stmt.end)}${stepArg}):`,
          ...genBlock(stmt.body, indent + 1, inner)
        ];
      }
      case 'BreakStatement':
        return [`${pad}break`];
      case 'ContinueStatement':
        return [`${pad}continue`];
      case 'FunctionDeclaration': {
        const fnScope = new Set(stmt.params);
        return [
          `${pad}def ${stmt.name}(${stmt.params.join(', ')}):`,
          ...genBlock(stmt.body, indent + 1, fnScope)
        ];
      }
      case 'ReturnStatement':
        return [`${pad}return${stmt.value ? ' ' + genExpr(stmt.value) : ''}`];
      case 'ExpressionStatement':
        return [`${pad}${genExpr(stmt.expression)}`];
      case 'WaitStatement':
        ctx.needsTime = true;
        return [`${pad}time.sleep(${genExpr(stmt.seconds)})`];
      case 'GraphicsStatement':
        ctx.unsupported.push(`Line ${stmt.line}: Velvet Creative graphics command "${stmt.command}" has no built-in standard Python equivalent.`);
        return [`${pad}# [Velvet Creative graphics command "${stmt.command}" is browser-canvas only]`];
      case 'EventHandlerStatement':
        ctx.unsupported.push(`Line ${stmt.line}: Velvet Creative "${stmt.event}" event loop is browser-canvas only.`);
        return [`${pad}# [Velvet Creative "${stmt.event}" event handler is browser-canvas only]`];
      default:
        return [`${pad}# Unsupported statement: ${stmt.type}`];
    }
  }

  function genPrintArg(expr) {
    if (expr.type === 'Literal' && (expr.dataType === 'string' || expr.dataType === 'number')) {
      return genExpr(expr);
    }
    ctx.needsStrHelper = true;
    return `_velvet_str(${genExpr(expr)})`;
  }

  function genExpr(expr) {
    switch (expr.type) {
      case 'Literal':
        if (expr.dataType === 'string') return JSON.stringify(expr.value);
        if (expr.dataType === 'boolean') return expr.value ? 'True' : 'False';
        if (expr.dataType === 'nothing') return 'None';
        return String(expr.value);
      case 'Identifier':
        return expr.name;
      case 'ListLiteral':
        return `[${expr.elements.map(genExpr).join(', ')}]`;
      case 'UnaryExpression':
        if (expr.operator === 'not') return `(not ${genExpr(expr.operand)})`;
        return `(${expr.operator}${genExpr(expr.operand)})`;
      case 'LogicalExpression':
        return `(${genExpr(expr.left)} ${expr.operator} ${genExpr(expr.right)})`;
      case 'BinaryExpression': {
        const l = genExpr(expr.left);
        const r = genExpr(expr.right);
        if (expr.operator === '^') return `(${l} ** ${r})`;
        if (expr.operator === 'contains') return `(${r} in ${l})`;
        if (expr.operator === 'in') return `(${l} in ${r})`;
        if (expr.operator === '+') {
          if (isDefinitelyStringExpr(expr.left) || isDefinitelyStringExpr(expr.right)) {
            ctx.needsStrHelper = true;
            const leftCode = expr.left.type === 'Literal' && expr.left.dataType === 'string' ? l : `_velvet_str(${l})`;
            const rightCode = expr.right.type === 'Literal' && expr.right.dataType === 'string' ? r : `_velvet_str(${r})`;
            return `(${leftCode} + ${rightCode})`;
          }
          if (!isDefinitelyNumberExpr(expr.left) || !isDefinitelyNumberExpr(expr.right)) {
            ctx.needsAddHelper = true;
            return `_velvet_add(${l}, ${r})`;
          }
        }
        return `(${l} ${expr.operator} ${r})`;
      }
      case 'IndexExpression':
        ctx.needsItemHelper = true;
        return `_velvet_item(${genExpr(expr.target)}, ${genExpr(expr.index)})`;
      case 'CallExpression': {
        const args = expr.args.map(genExpr);
        if (userFunctions.has(expr.callee)) {
          return `${expr.callee}(${args.join(', ')})`;
        }
        if (PY_STDLIB_MAP[expr.callee]) {
          if (['floor', 'ceil', 'sqrt', 'sin', 'cos', 'tan', 'atan2', 'pi'].includes(expr.callee)) ctx.needsMath = true;
          if (['random_number', 'random_decimal', 'random_choice'].includes(expr.callee)) ctx.needsRandom = true;
          if (expr.callee.startsWith('current_')) ctx.needsDatetime = true;
          if (expr.callee === 'timestamp_ms') ctx.needsTime = true;
          if (expr.callee === 'to_text') ctx.needsStrHelper = true;
          return PY_STDLIB_MAP[expr.callee](args);
        }
        return `${expr.callee}(${args.join(', ')})`;
      }
      default:
        return 'None';
    }
  }

  const bodyLines = genBlock(ast.body, 0, declaredTopLevel);
  const header = [];
  if (ctx.needsMath) header.push('import math');
  if (ctx.needsRandom) header.push('import random');
  if (ctx.needsDatetime) header.push('import datetime');
  if (ctx.needsTime) header.push('import time');

  const helpers = [];
  if (ctx.needsStrHelper) {
    helpers.push(
      'def _velvet_str(val):',
      '  if val is None: return "nothing"',
      '  if isinstance(val, bool): return "true" if val else "false"',
      '  if isinstance(val, float) and val.is_integer(): return str(int(val))',
      '  return str(val)'
    );
  }
  if (ctx.needsAddHelper) {
    ctx.needsStrHelper = true;
    helpers.push(
      'def _velvet_add(left, right):',
      '  if isinstance(left, list) and not isinstance(right, list):',
      '    left.append(right)',
      '    return left',
      '  if isinstance(left, str) or isinstance(right, str):',
      '    return _velvet_str(left) + _velvet_str(right)',
      '  return left + right'
    );
    if (!helpers.some(l => l.startsWith('def _velvet_str'))) {
      helpers.unshift(
        'def _velvet_str(val):',
        '  if val is None: return "nothing"',
        '  if isinstance(val, bool): return "true" if val else "false"',
        '  if isinstance(val, float) and val.is_integer(): return str(int(val))',
        '  return str(val)'
      );
    }
  }
  if (ctx.needsItemHelper) {
    helpers.push(
      'def _velvet_item(seq, idx):',
      '  return seq[int(idx) - 1]'
    );
  }
  if (ctx.needsCountHelper) {
    helpers.push(
      'def _velvet_range(start, end, step=None):',
      '  s = step if step is not None else (1 if start <= end else -1)',
      '  cur = start',
      '  while (cur <= end if s > 0 else cur >= end):',
      '    yield cur',
      '    cur += s'
    );
  }

  const sections = [];
  if (header.length) sections.push(header.join('\n'));
  if (helpers.length) sections.push(helpers.join('\n'));
  sections.push(bodyLines.join('\n'));

  return {
    language: 'python',
    code: sections.join('\n\n'),
    supported: ctx.unsupported.length === 0,
    unsupportedFeatures: ctx.unsupported
  };
}

function translateToJavaScript(ast) {
  const ctx = {
    needsStrHelper: false,
    needsAddHelper: false,
    needsItemHelper: false,
    needsAskHelper: false,
    unsupported: []
  };

  const userFunctions = new Set(ast.body.filter(s => s.type === 'FunctionDeclaration').map(s => s.name));
  const declaredTopLevel = new Set();

  function genBlock(stmts, indent, declared) {
    const lines = [];
    for (const s of stmts) {
      lines.push(...genStmt(s, indent, declared));
    }
    return lines;
  }

  function genStmt(stmt, indent, declared) {
    const pad = '  '.repeat(indent);
    switch (stmt.type) {
      case 'PrintStatement': {
        ctx.needsStrHelper = true;
        if (stmt.expressions.length === 1) {
          return [`${pad}console.log(_velvetStr(${genExpr(stmt.expressions[0])}));`];
        }
        return [`${pad}console.log(${stmt.expressions.map(e => `_velvetStr(${genExpr(e)})`).join(' + " " + ')});`];
      }
      case 'DeclareStatement':
      case 'LetStatement':
        if (declared.has(stmt.name)) {
          return [`${pad}${stmt.name} = ${genExpr(stmt.value)};`];
        }
        declared.add(stmt.name);
        return [`${pad}let ${stmt.name} = ${genExpr(stmt.value)};`];
      case 'AssignStatement':
        return [`${pad}${stmt.name} = ${genExpr(stmt.value)};`];
      case 'SetListItemStatement':
        return [`${pad}${stmt.listName}[${genExpr(stmt.index)} - 1] = ${genExpr(stmt.value)};`];
      case 'AddToStatement':
        ctx.needsAddHelper = true;
        return [`${pad}${stmt.target} = _velvetAdd(${stmt.target}, ${genExpr(stmt.value)});`];
      case 'AppendStatement':
        return [`${pad}${stmt.target}.push(${genExpr(stmt.value)});`];
      case 'CompoundUpdateStatement': {
        const opMap = { add: '+=', subtract: '-=', multiply: '*=', divide: '/=' };
        return [`${pad}${stmt.target} ${opMap[stmt.op]} ${genExpr(stmt.value)};`];
      }
      case 'RemoveListStatement':
        if (stmt.mode === 'index') {
          return [`${pad}${stmt.listName}.splice(${genExpr(stmt.expr)} - 1, 1);`];
        }
        return [
          `${pad}{ const _idx = ${stmt.listName}.indexOf(${genExpr(stmt.expr)}); if (_idx !== -1) ${stmt.listName}.splice(_idx, 1); }`
        ];
      case 'AskStatement':
        ctx.needsAskHelper = true;
        if (declared.has(stmt.target)) {
          return [`${pad}${stmt.target} = _velvetAsk(${genExpr(stmt.prompt)});`];
        }
        declared.add(stmt.target);
        return [`${pad}let ${stmt.target} = _velvetAsk(${genExpr(stmt.prompt)});`];
      case 'IfStatement': {
        const out = [];
        stmt.branches.forEach((b, idx) => {
          const kw = idx === 0 ? 'if' : '} else if';
          out.push(`${pad}${kw} (${genExpr(b.condition)}) {`);
          out.push(...genBlock(b.body, indent + 1, new Set(declared)));
        });
        if (stmt.elseBody) {
          out.push(`${pad}} else {`);
          out.push(...genBlock(stmt.elseBody, indent + 1, new Set(declared)));
        }
        out.push(`${pad}}`);
        return out;
      }
      case 'RepeatTimesStatement':
        return [
          `${pad}for (let _i = 0; _i < Math.floor(${genExpr(stmt.count)}); _i++) {`,
          ...genBlock(stmt.body, indent + 1, new Set(declared)),
          `${pad}}`
        ];
      case 'WhileStatement':
        return [
          `${pad}while (${genExpr(stmt.condition)}) {`,
          ...genBlock(stmt.body, indent + 1, new Set(declared)),
          `${pad}}`
        ];
      case 'ForEachStatement':
        return [
          `${pad}for (const ${stmt.variable} of ${genExpr(stmt.iterable)}) {`,
          ...genBlock(stmt.body, indent + 1, new Set([...declared, stmt.variable])),
          `${pad}}`
        ];
      case 'CountRangeStatement': {
        const s = genExpr(stmt.start);
        const e = genExpr(stmt.end);
        const st = stmt.step ? genExpr(stmt.step) : `(${s} <= ${e} ? 1 : -1)`;
        return [
          `${pad}for (let ${stmt.variable} = ${s}, _step = ${st}; _step > 0 ? ${stmt.variable} <= ${e} : ${stmt.variable} >= ${e}; ${stmt.variable} += _step) {`,
          ...genBlock(stmt.body, indent + 1, new Set([...declared, stmt.variable])),
          `${pad}}`
        ];
      }
      case 'BreakStatement':
        return [`${pad}break;`];
      case 'ContinueStatement':
        return [`${pad}continue;`];
      case 'FunctionDeclaration':
        return [
          `${pad}function ${stmt.name}(${stmt.params.join(', ')}) {`,
          ...genBlock(stmt.body, indent + 1, new Set(stmt.params)),
          `${pad}}`
        ];
      case 'ReturnStatement':
        return [`${pad}return${stmt.value ? ' ' + genExpr(stmt.value) : ''};`];
      case 'ExpressionStatement':
        return [`${pad}${genExpr(stmt.expression)};`];
      case 'WaitStatement':
        ctx.unsupported.push(`Line ${stmt.line}: Blocking "wait" is not directly available in synchronous JavaScript without async/await.`);
        return [`${pad}// [Velvet "wait ${genExpr(stmt.seconds)}s" requires async/await in JavaScript]`];
      case 'GraphicsStatement':
        ctx.unsupported.push(`Line ${stmt.line}: Velvet Creative graphics command "${stmt.command}" requires an HTML5 Canvas context.`);
        return [`${pad}// [Velvet Creative graphics command "${stmt.command}" is Studio/Creative canvas only]`];
      case 'EventHandlerStatement':
        ctx.unsupported.push(`Line ${stmt.line}: Velvet Creative "${stmt.event}" event loop is Studio/Creative canvas only.`);
        return [`${pad}// [Velvet Creative "${stmt.event}" event handler is Studio/Creative canvas only]`];
      default:
        return [`${pad}// Unsupported statement: ${stmt.type}`];
    }
  }

  function genExpr(expr) {
    switch (expr.type) {
      case 'Literal':
        if (expr.dataType === 'string') return JSON.stringify(expr.value);
        if (expr.dataType === 'boolean') return expr.value ? 'true' : 'false';
        if (expr.dataType === 'nothing') return 'null';
        return String(expr.value);
      case 'Identifier':
        return expr.name;
      case 'ListLiteral':
        return `[${expr.elements.map(genExpr).join(', ')}]`;
      case 'UnaryExpression':
        if (expr.operator === 'not') return `(!${genExpr(expr.operand)})`;
        return `(${expr.operator}${genExpr(expr.operand)})`;
      case 'LogicalExpression':
        return `(${genExpr(expr.left)} ${expr.operator === 'and' ? '&&' : '||'} ${genExpr(expr.right)})`;
      case 'BinaryExpression': {
        const l = genExpr(expr.left);
        const r = genExpr(expr.right);
        if (expr.operator === '^') return `(${l} ** ${r})`;
        if (expr.operator === '==') return `(${l} === ${r})`;
        if (expr.operator === '!=') return `(${l} !== ${r})`;
        if (expr.operator === 'contains') return `${l}.includes(${r})`;
        if (expr.operator === 'in') return `${r}.includes(${l})`;
        if (expr.operator === '+') {
          if (isDefinitelyStringExpr(expr.left) || isDefinitelyStringExpr(expr.right)) {
            ctx.needsStrHelper = true;
            const leftCode = expr.left.type === 'Literal' && expr.left.dataType === 'string' ? l : `_velvetStr(${l})`;
            const rightCode = expr.right.type === 'Literal' && expr.right.dataType === 'string' ? r : `_velvetStr(${r})`;
            return `(${leftCode} + ${rightCode})`;
          }
          if (!isDefinitelyNumberExpr(expr.left) || !isDefinitelyNumberExpr(expr.right)) {
            ctx.needsAddHelper = true;
            return `_velvetAdd(${l}, ${r})`;
          }
        }
        return `(${l} ${expr.operator} ${r})`;
      }
      case 'IndexExpression':
        ctx.needsItemHelper = true;
        return `_velvetItem(${genExpr(expr.target)}, ${genExpr(expr.index)})`;
      case 'CallExpression': {
        const args = expr.args.map(genExpr);
        if (userFunctions.has(expr.callee)) {
          return `${expr.callee}(${args.join(', ')})`;
        }
        if (JS_STDLIB_MAP[expr.callee]) {
          if (expr.callee === 'to_text') ctx.needsStrHelper = true;
          return JS_STDLIB_MAP[expr.callee](args);
        }
        return `${expr.callee}(${args.join(', ')})`;
      }
      default:
        return 'null';
    }
  }

  const bodyLines = genBlock(ast.body, 0, declaredTopLevel);
  const helpers = [];
  if (ctx.needsStrHelper || ctx.needsAddHelper) {
    helpers.push(
      'function _velvetStr(val) {',
      '  if (val === null || val === undefined) return "nothing";',
      '  if (Array.isArray(val)) return "[" + val.map(v => typeof v === "string" ? JSON.stringify(v) : _velvetStr(v)).join(", ") + "]";',
      '  return String(val);',
      '}'
    );
  }
  if (ctx.needsAddHelper) {
    helpers.push(
      'function _velvetAdd(left, right) {',
      '  if (Array.isArray(left) && !Array.isArray(right)) { left.push(right); return left; }',
      '  if (typeof left === "string" || typeof right === "string") return _velvetStr(left) + _velvetStr(right);',
      '  return left + right;',
      '}'
    );
  }
  if (ctx.needsItemHelper) {
    helpers.push(
      'function _velvetItem(seq, idx) {',
      '  return seq[idx - 1];',
      '}'
    );
  }
  if (ctx.needsAskHelper) {
    helpers.push(
      'function _velvetAsk(msg) {',
      '  return typeof prompt === "function" ? (prompt(msg) ?? "") : "";',
      '}'
    );
    ctx.unsupported.push('Note: "ask" uses browser prompt() in standalone JS; in Node.js CLI, provide readline input.');
  }

  const sections = [];
  if (helpers.length) sections.push(helpers.join('\n'));
  sections.push(bodyLines.join('\n'));

  return {
    language: 'javascript',
    code: sections.join('\n\n'),
    supported: ctx.unsupported.length === 0,
    unsupportedFeatures: ctx.unsupported
  };
}

function isDefinitelyStringExpr(expr) {
  if (!expr) return false;
  if (expr.type === 'Literal' && expr.dataType === 'string') return true;
  if (expr.type === 'CallExpression' && ['uppercase', 'lowercase', 'trim', 'replace_text', 'join', 'to_text'].includes(expr.callee)) return true;
  if (expr.type === 'BinaryExpression' && expr.operator === '+') {
    return isDefinitelyStringExpr(expr.left) || isDefinitelyStringExpr(expr.right);
  }
  return false;
}

function isDefinitelyNumberExpr(expr) {
  if (!expr) return false;
  if (expr.type === 'Literal' && expr.dataType === 'number') return true;
  if (expr.type === 'UnaryExpression' && (expr.operator === '-' || expr.operator === '+')) return true;
  if (expr.type === 'BinaryExpression' && ['-', '*', '/', '%', '^'].includes(expr.operator)) return true;
  if (expr.type === 'BinaryExpression' && expr.operator === '+') {
    return isDefinitelyNumberExpr(expr.left) && isDefinitelyNumberExpr(expr.right);
  }
  return false;
}
