# velvet.

**Code in your own words.**

**Live Web App:** https://ashmitamanikandan-sys.github.io/velvet./  
**Repository:** https://github.com/ashmitamanikandan-sys/velvet.  
**Version:** `0.1.0` · **Licence:** MIT · **Zero Dependencies** · **Offline-Capable**

---

## Overview

**Velvet** (`.vlt`) is a human-first educational programming language, browser-based coding studio, visual execution debugger, and creative canvas environment.

It is designed so beginners and students can express computational ideas in clear, English-inspired instructions while learning real programming fundamentals — variables, data types, operator precedence, conditionals, loops, 1-based lists, functions, scope, recursion, and debugging.

Unlike AI wrappers or hardcoded demos, **Velvet runs on a genuine, deterministic language engine** built from scratch in ES Modules, shared identically between the browser (isolated inside a Web Worker) and a standalone Node.js terminal CLI.

---

## Live Demo & Syntax Preview

Try it directly in your browser at **[https://ashmitamanikandan-sys.github.io/velvet./](https://ashmitamanikandan-sys.github.io/velvet./)** — no sign-up, backend, or installation required.

```velvet
# Express equivalent ideas naturally
remember "world" as name

repeat 3 times
  say "Hello, " + name
end
```

```velvet
# Functions, conditions, and 1-based lists
remember ["apple", "banana", "orange"] as fruits
add "mango" to fruits

define greet_first with items
  if length of items is greater than 0
    return "First item: " + item 1 of items
  end
  return "List is empty"
end

say greet_first(fruits)
```

---

## Core Ecosystem

| Module | Purpose |
| --- | --- |
| **Velvet Studio** | Interactive editor with syntax highlighting, line numbers, auto-indent, bracket/quote pairing, undo/redo, find/replace, grammar autocomplete, `.vlt` import/export, `#share=` URL links, and non-blocking Web Worker execution with instant **Stop** cancellation. |
| **Velvet Lens** | Visual execution inspector featuring **Thought Mode** (plain-English explanation of each runtime step), **Memory Mode** (live Global & Local scope diffs with expandable lists), **Time-Travel Debugger** (step forward/backward across memory, output, and canvas graphics up to 1,500 steps), and **AST Translation** to Python 3 and JavaScript. |
| **Velvet Academy** | 12-chapter interactive curriculum (24 lessons) with runnable examples, hints, behaviour-based exercise validation (accepting equivalent English phrasings), local progress persistence, and toggleable XP milestones. |
| **Velvet Creative** | 2D HTML5 Canvas environment supporting geometric primitives, colour helpers, coordinate transforms, `every frame` animations, keyboard/pointer events, interactive examples (solar system, geometric flower, maze, Star Collector), and PNG export. |
| **Velvet Library** | Local project management backed by IndexedDB, 14 official executable examples, and 7 functional starter templates. |
| **Velvet CLI** | Standalone Node.js `.vlt` file runner and interactive REPL sharing the exact same interpreter semantics. |

---

## Language & Engineering Architecture

```text
Source (.vlt)
  → Lexer (src/core/lexer.js)              — Line/column spans, comments, straight & curly quotes
  → Token Normaliser & Parser (parser.js) — Deterministic English syntax → AST (strings untouched)
  → Static Validator (validator.js)       — Control-flow & parameter checks before execution
  → Interpreter (interpreter.js)          — Isolated async runtime with step/recursion/output/memory limits
  → Trace & Translators (translator.js)   — Execution snapshots + AST-based Python 3 & JS generation
```

### Security & Reliability Highlights
- **Zero `eval()` / `Function()`**: Programs never execute as host JavaScript.
- **Worker Isolation & Safeguards**: Browser programs run in a Web Worker with configurable limits (`100,000` steps, `120` recursion depth, `2,000` output lines, `10,000` list items, `1,500` trace frames) and true cancellation (`worker.terminate()`).
- **Teacher-Style Diagnostics**: Deterministic, source-aware errors explain the category, line/column, plain-English reason, educational context, and optional consent-based **Apply Fix** actions.
- **Untrusted Input Safety**: Imported `.vlt` files and `#share=` URL fragments are sanitised, size-bounded, and never auto-executed on load.
- **Offline-First Static Architecture**: Zero third-party npm runtime dependencies; caches cleanly via Service Worker (`sw.js`) for offline use after the first visit.

---

## Automated Verification

- **Unit & Integration Tests (`30 / 30` passing):** Covers lexing, English aliases, precedence, conditions, loops, functions/scope, 1-based lists, `ask` input, safety guards, teacher diagnostics, time-travel replay, live Python 3 & Node.js execution of AST-translated programs, all 14 official examples, all 7 templates, all 24 Academy lessons, CLI execution, and `.vlt` / `#share=` round-trips.
- **Headless Browser QA (`11 / 11` passing):** Verified live homepage execution, Studio error + Apply Fix, Lens backward time-travel restoration, Python AST translation, Creative Canvas rendering & PNG export, Academy behavioural validation, Command Palette (`Ctrl+K` / `Cmd+K`), Desktop (`1280×800`) and Tablet (`1024×768`, `768×1024`) responsive layouts with zero horizontal overflow, `#share=` safety, and Service Worker offline execution.

---

## Known Limitations (`v0.1.0`)
- Supports documented deterministic English patterns rather than unrestricted free-form English prose.
- Time-travel trace history is bounded at `1,500` steps per run.
- Live `every frame` / `when ...` event handlers run in real-time Canvas mode rather than offline time-travel replay.
- Canvas artwork exports as PNG; SVG export is omitted because rendering targets raster HTML5 Canvas.
- Browser projects are stored locally in IndexedDB/localStorage with no cloud sync; export `.vlt` files for permanent backups.
- Creative canvas graphics commands are browser-only and display a graceful notice in the terminal CLI.

---

<details>
<summary><strong>Developer &amp; CLI Usage (Running Locally)</strong></summary>

### Requirements
- Node.js `>= 18.0.0`

### Terminal Interpreter & REPL
```bash
node bin/velvet.js examples/hello.vlt
node bin/velvet.js --repl
```

### Run Automated Tests
```bash
npm test
npm run test:all
```

### Local Static Preview
```bash
npm run serve
```
Then visit `http://127.0.0.1:4173` (use HTTP rather than `file://` so Web Workers and Service Workers remain enabled).

</details>

---

## Licence & Documentation
- Licence: [MIT](LICENSE) — Copyright © 2026 Ashmita Manikandan
- [Language Specification](docs/LANGUAGE_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)
