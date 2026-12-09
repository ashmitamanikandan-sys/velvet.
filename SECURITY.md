# Security Policy

## Reporting a Vulnerability
If you discover a security issue (such as XSS in output rendering, prototype pollution, sandbox escape, or unbounded resource exhaustion), please report it privately to the repository maintainers rather than opening a public exploit issue.

## Security Model of Velvet
- **Untrusted Input**: All `.vlt` files, editor code, and `#share=` URL links are treated as untrusted input.
- **No `eval()` / `Function()`**: Velvet executes programs exclusively through its own AST interpreter inside a Web Worker (browser) or explicit scope environment (CLI).
- **No Auto-Execution**: Imported `.vlt` files and shared URL links are displayed for inspection and never executed automatically.
- **Safe Output Rendering**: Text output is rendered via text/escaped HTML; graphics commands emit structured drawing instructions rendered only on an isolated Canvas 2D context.
- **No Telemetry or External Secrets**: Velvet collects zero telemetry and requires no API keys.
