# Velvet Architecture Overview

Velvet uses a modular, zero-dependency ES Module architecture shared between the browser environment and the Node.js CLI.

## Execution Pipeline

```
Source Code (.vlt)
  → Lexer (src/core/lexer.js) — tokens with line/column, quote & comment handling
  → Parser & Token Normalisation (src/core/parser.js) — structured AST
  → Static Validator (src/core/validator.js) — control-flow & parameter validation
  → Interpreter (src/core/interpreter.js) — async scope-based execution with safety limits
  → Trace & Diagnostics (src/core/errors.js) — Thought/Memory/Output/Canvas snapshots
  → Output / Canvas / Lens / CLI
```

## Directory Layout

- `src/core/` — Pure language engine (lexer, grammar metadata, parser, validator, stdlib, interpreter, AST translators, formatter, diagnostics, optional future tutor interface).
- `src/runtime/` — Browser execution isolation (`velvet-worker.js`, `worker-client.js`) and safe 2D Canvas renderer (`canvas-renderer.js`).
- `src/storage/` — IndexedDB project & progress persistence, `localStorage` preferences, `.vlt` file import/export, and `#share=` URL fragment codec.
- `src/data/` — Official examples, templates, 12-chapter Academy curriculum, and documentation content.
- `src/ui/` — Literary luxury dark UI, syntax highlighter, Velvet Lens panel, views, and application controller.
- `bin/velvet.js` — Standalone terminal interpreter and REPL.
- `sw.js` — Versioned Service Worker cache for offline support.
