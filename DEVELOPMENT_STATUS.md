# Velvet Development Status

**Version:** 0.1.0  
**Current Phase:** Phase 9 (Final Quality Assurance) — Initial Beta Baseline Complete  
**Last Updated:** 2026-12-09

## Architectural Decisions
1. **Zero-dependency ES Modules (`type: "module"`)**: Both browser (Web Worker + main UI) and Node.js (CLI + test runner) share the exact same `src/core/` language engine with zero external npm dependencies, ensuring static hosting compatibility (GitHub Pages), offline simplicity, and minimal supply-chain surface.
2. **1-based List Indexing**: Lists use 1-based indexing (`item 1 of fruits`, `fruits[1]`) to match natural human counting. Python and JavaScript AST translators convert indices automatically and document this clearly.
3. **Token-level Natural Language Normalisation**: Normalisation runs on lexed tokens rather than raw regex string replacement, protecting quoted strings and identifiers from alteration.
4. **Isolated Execution**: Browser code runs inside a Web Worker (`src/runtime/velvet-worker.js`) with step, recursion, output, list-size, and time-travel trace caps, and hard cancellation via `worker.terminate()`. Zero `eval()` or `Function()` usage.
5. **Deterministic Time-Travel Execution Trace**: Every step records line number, plain-English Thought explanation, Memory Mode scope diff/snapshot, output array, and graphics command list up to 1,500 steps so backward stepping restores exact state cleanly.

## Completed Functionality
- Phase 0: Project initialised from scratch (`package.json`, `.gitignore`, MIT `LICENSE`, repo docs)
- Phase 1: Core language engine (`lexer.js`, `grammar.js`, `parser.js`, `validator.js`, `stdlib.js`, `interpreter.js`, `formatter.js`)
- Phase 2: Execution safeguards, teacher-style diagnostics (`errors.js`), runtime tracing, CLI (`bin/velvet.js`) with REPL
- Phase 3: Literary luxury design system (`styles/velvet.css`), homepage with live demo, Studio editor, navigation, settings, Command Palette (`Ctrl+K`/`Cmd+K`)
- Phase 4: Velvet Lens (Thought Mode, Memory Mode, Time-Travel Debugger, AST-based Python 3 and JavaScript translators)
- Phase 5: Velvet Academy (12 chapters, 24 lessons, behavioural validation, hints, IndexedDB progress, toggleable XP & milestones)
- Phase 6: Velvet Creative (Canvas graphics, animations, keyboard/pointer events, 8+ creative examples, PNG export)
- Phase 7: Velvet Library, IndexedDB/localStorage persistence, `.vlt` import/export, `#share=` URL links (without auto-execution), Service Worker offline cache (`sw.js`)
- Phase 8: In-app Documentation (`src/data/docs.js`) and repository documentation (`README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, `SECURITY.md`, `docs/ARCHITECTURE.md`, `docs/LANGUAGE_SPEC.md`, `.nojekyll`)
- Phase 9: Unit, integration, translation, CLI, and headless Chrome end-to-end browser/offline/responsive QA

## Remaining / Future Work
- Optional future AI tutor provider integration (`src/core/tutor-extension.js` interface is prepared; intentionally inactive in v0.1.0)
- SVG export (omitted intentionally because rendering uses raster HTML5 Canvas 2D)
- Optional local font asset bundling if bespoke webfont files are chosen by the owner (currently uses zero-external-request editorial serif/sans/mono stacks)

## Tests Executed & Results
- `node --test tests/unit tests/integration`: **30/30 passed** (includes real Python 3.13.14 & Node.js v20.18.0 execution of translated Velvet programs, all 14 official examples, all 7 templates, all 24 Academy lesson examples, and CLI `.vlt` execution).
- `node tests/browser-qa.mjs` (Headless Google Chrome via CDP against `scripts/dev-server.js`): **All 11 end-to-end checks passed** (homepage live demo, Studio error + Apply Fix, Lens backward time-travel, AST Python translation, Creative PNG canvas rendering, Academy behavioural validation, Command Palette, Desktop 1280x800 + Tablet 1024x768 & 768x1024 zero-overflow checks, `#share=` no-auto-execute security check, and Service Worker offline execution).

## Known Bugs & Limitations
- See `README.md` ("Current Limitations (v0.1.0)") for full documented boundaries.
- Interactive `every frame` / `when ...` live handlers run in real-time Canvas mode rather than offline time-travel replay.
- `index.html` must be served over HTTP/HTTPS (e.g., `npm run serve` or GitHub Pages) rather than `file://` for Web Workers and Service Workers.

## Next Implementation Steps
1. Owner to confirm copyright holder name in `LICENSE` and repository URL if publishing to GitHub.
2. Push repository to GitHub and enable GitHub Pages static hosting if ready to publish.
