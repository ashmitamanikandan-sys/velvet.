# Changelog

## v0.1.0 (Initial Public Beta Baseline)
- **Core Language Engine (`src/core/`)**: Lexer with straight & curly quote support, token-level natural-language normalisation, recursive-descent parser, AST validator, isolated async interpreter, 1-based list indexing, standard library (math, random, text, lists, time, colours, collisions), formatter, and teacher-style educational diagnostics with optional consent-based fixes.
- **Runtime & Safety (`src/runtime/`)**: Web Worker isolation, genuine cancellation, step/recursion/output/list-size guards, and HTML5 Canvas renderer with PNG export.
- **Velvet Lens**: Thought Mode, Memory Mode with scope diffing and expandable lists, bounded time-travel debugger restoring memory/output/graphics, and AST-based Python 3 and JavaScript translators.
- **Velvet Studio & Creative**: Literary luxury dark interface, syntax-highlighted editor with line numbers, auto-indent, bracket/quote pairing, undo/redo, find/replace, grammar autocomplete, `.vlt` import/export, URL fragment sharing, and interactive canvas events (`every frame`, click, pointer, keyboard).
- **Velvet Academy**: 12 chapters (24 lessons) with behavioural validation, hints, local progress, and toggleable XP/milestones.
- **Velvet Library & Offline**: IndexedDB project storage, official example gallery, 7 functional templates, Command Palette (`Ctrl+K`/`Cmd+K`), and versioned Service Worker offline cache.
- **Velvet CLI**: Standalone Node.js `.vlt` runner and interactive REPL (`bin/velvet.js`).
