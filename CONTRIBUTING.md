# Contributing to Velvet

Thank you for your interest in contributing to Velvet!

## Development Principles
1. **Zero-dependency core**: Keep `src/core/` pure ES Modules that run identically in modern browsers and Node.js without external runtime dependencies.
2. **No `eval()` or host-code injection**: Never interpret Velvet using JavaScript `eval()`, `Function()`, or unsanitised HTML insertion.
3. **Teacher-style errors**: Any new grammar feature or runtime guard should include clear plain-English diagnostics in `src/core/errors.js`.
4. **Tests are mandatory**: Add unit or integration tests under `tests/` and verify `npm test` passes before submitting changes.

## Local Development Workflow
1. Clone the repository.
2. Run the test suite: `npm test`
3. Start the static server: `npm run serve`
4. Open `http://127.0.0.1:4173` in your browser.
