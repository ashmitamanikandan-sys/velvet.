import { Diagnostics } from './errors.js';

/**
 * Static semantic validation pass over the parsed AST.
 * Checks structural rules without executing the program.
 */
export function validateAST(ast, source) {
  const ctx = {
    loopDepth: 0,
    functionDepth: 0,
    source
  };
  validateBlock(ast.body, ctx);
  return ast;
}

function validateBlock(statements, ctx) {
  for (const stmt of statements) {
    validateStatement(stmt, ctx);
  }
}

function validateStatement(stmt, ctx) {
  switch (stmt.type) {
    case 'BreakStatement':
      if (ctx.loopDepth === 0) {
        throw Diagnostics.ambiguousOrUnsupported(
          stmt.line,
          stmt.column || 1,
          ctx.source,
          '"break" / "stop loop" can only be used inside a loop.',
          'Place this inside a "repeat", "while", "for each", or "count" block.',
          'Control Flow Error'
        );
      }
      break;

    case 'ContinueStatement':
      if (ctx.loopDepth === 0) {
        throw Diagnostics.ambiguousOrUnsupported(
          stmt.line,
          stmt.column || 1,
          ctx.source,
          '"continue" / "skip" can only be used inside a loop.',
          'Place this inside a "repeat", "while", "for each", or "count" block.',
          'Control Flow Error'
        );
      }
      break;

    case 'ReturnStatement':
      if (ctx.functionDepth === 0) {
        throw Diagnostics.ambiguousOrUnsupported(
          stmt.line,
          stmt.column || 1,
          ctx.source,
          '"return" can only be used inside a "define" function.',
          'Use "return" inside a function to send a value back to the caller.',
          'Control Flow Error'
        );
      }
      break;

    case 'IfStatement':
      for (const b of stmt.branches) {
        validateBlock(b.body, ctx);
      }
      if (stmt.elseBody) {
        validateBlock(stmt.elseBody, ctx);
      }
      break;

    case 'RepeatTimesStatement':
    case 'WhileStatement':
    case 'ForEachStatement':
    case 'CountRangeStatement':
      ctx.loopDepth++;
      validateBlock(stmt.body, ctx);
      ctx.loopDepth--;
      break;

    case 'FunctionDeclaration': {
      const seen = new Set();
      for (const p of stmt.params) {
        if (seen.has(p)) {
          throw Diagnostics.ambiguousOrUnsupported(
            stmt.line,
            stmt.column || 1,
            ctx.source,
            `Duplicate parameter name "${p}" in function "${stmt.name}".`,
            'Give each parameter a distinct name.',
            'Function Arguments'
          );
        }
        seen.add(p);
      }
      ctx.functionDepth++;
      const savedLoop = ctx.loopDepth;
      ctx.loopDepth = 0;
      validateBlock(stmt.body, ctx);
      ctx.loopDepth = savedLoop;
      ctx.functionDepth--;
      break;
    }

    case 'EventHandlerStatement': {
      const savedLoop = ctx.loopDepth;
      ctx.loopDepth = 0;
      validateBlock(stmt.body, ctx);
      ctx.loopDepth = savedLoop;
      break;
    }

    default:
      break;
  }
}
