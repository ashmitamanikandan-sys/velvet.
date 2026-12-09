#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { VelvetRuntime, VelvetError, parse } from '../src/core/index.js';

const VERSION = '0.1.0';

function printHelp() {
  console.log(`velvet. v${VERSION} — Code in your own words.

Usage:
  velvet <file.vlt>       Run a Velvet program file
  velvet --repl           Start an interactive Velvet REPL
  velvet --version        Show version information
  velvet --help           Show this help message

Without global installation:
  node bin/velvet.js <file.vlt>

Note:
  Creative canvas graphics and pointer/frame events are browser-only.
  In the terminal, Velvet explains browser-only graphics lines rather than crashing.`);
}

async function promptLine(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  return new Promise((resolve) => {
    rl.question(`${question} `, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function runFile(filePath) {
  const resolved = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(resolved)) {
    console.error(`Could not find file: ${resolved}`);
    process.exit(2);
  }
  const source = fs.readFileSync(resolved, 'utf8');

  // Check for browser-only Creative constructs to inform the terminal user gracefully
  let hasBrowserOnly = false;
  try {
    const ast = parse(source);
    hasBrowserOnly = containsCreativeStatements(ast.body);
  } catch (err) {
    if (err instanceof VelvetError) {
      console.error(err.formatTerminal());
      process.exit(1);
    }
    throw err;
  }

  const runtime = new VelvetRuntime(source, {
    recordTrace: false,
    onOutput: (line) => console.log(line),
    onInput: (q) => promptLine(q)
  });

  try {
    await runtime.run();
    if (hasBrowserOnly) {
      console.error('\n[Note] This program uses Velvet Creative canvas graphics or event blocks, which only render in the browser (Studio / Creative). Non-graphics instructions ran normally.');
    }
    process.exit(0);
  } catch (err) {
    if (err instanceof VelvetError) {
      console.error(err.formatTerminal());
      process.exit(1);
    }
    console.error(err?.message || String(err));
    process.exit(1);
  }
}

function containsCreativeStatements(stmts) {
  for (const s of stmts) {
    if (s.type === 'GraphicsStatement' || s.type === 'EventHandlerStatement') return true;
    if (s.body && containsCreativeStatements(s.body)) return true;
    if (s.branches && s.branches.some(b => containsCreativeStatements(b.body))) return true;
    if (s.elseBody && containsCreativeStatements(s.elseBody)) return true;
  }
  return false;
}

async function startRepl() {
  console.log(`velvet. v${VERSION} interactive REPL — Type Velvet instructions, or "exit" to quit.`);
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'velvet> '
  });

  const historyLines = [];
  let buffer = [];
  let blockDepth = 0;

  rl.prompt();
  rl.on('line', async (raw) => {
    const line = raw;
    const trimmed = line.trim();

    if (blockDepth === 0 && (trimmed === 'exit' || trimmed === 'quit')) {
      rl.close();
      return;
    }
    if (blockDepth === 0 && trimmed === '') {
      rl.prompt();
      return;
    }

    if (/^(if|repeat|while|for|count|define|function|every|when|on|as\s+long\s+as)\b/i.test(trimmed)) {
      blockDepth++;
    } else if (/^end\b/i.test(trimmed) && blockDepth > 0) {
      blockDepth--;
    }

    buffer.push(line);
    if (blockDepth > 0) {
      rl.setPrompt('...     ');
      rl.prompt();
      return;
    }

    const snippet = buffer.join('\n');
    buffer = [];
    rl.setPrompt('velvet> ');

    const combined = [...historyLines, snippet].join('\n');
    let previousCount = 0;
    const priorOutput = [];

    // Re-evaluate prior statements silently if needed, or simpler: run combined while only printing new output
    if (historyLines.length > 0) {
      try {
        const prevRes = await new VelvetRuntime(historyLines.join('\n'), { recordTrace: false }).run();
        previousCount = prevRes.output.length;
      } catch {
        previousCount = 0;
      }
    }

    try {
      const rt = new VelvetRuntime(combined, {
        recordTrace: false,
        onInput: async (q) => {
          return new Promise(res => rl.question(`${q} `, res));
        }
      });
      const res = await rt.run();
      for (const lineOut of res.output.slice(previousCount)) {
        console.log(lineOut);
      }
      // Keep non-printing definitions/variables in session history so REPL remembers variables & functions
      if (!/^(say|print|display|write)\b/i.test(trimmed)) {
        historyLines.push(snippet);
      }
    } catch (err) {
      if (err instanceof VelvetError) {
        console.error(err.formatTerminal());
      } else {
        console.error(err?.message || String(err));
      }
    }

    rl.prompt();
  });

  rl.on('close', () => {
    process.exit(0);
  });
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  printHelp();
  process.exit(0);
}
if (args.includes('--version') || args.includes('-v')) {
  console.log(`velvet. v${VERSION}`);
  process.exit(0);
}
if (args.includes('--repl') || args.includes('-i')) {
  await startRepl();
} else {
  await runFile(args[0]);
}
