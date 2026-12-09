export const DOC_SECTIONS = [
  {
    id: 'what-is-velvet',
    title: 'What Velvet Is',
    group: 'Introduction',
    summary: 'A human-first educational programming language and creative environment.',
    body: [
      'Velvet is a genuine, deterministic programming language designed so beginners can read and write computational ideas using natural English phrasing, while still learning real concepts like variables, scope, lists, conditions, loops, functions, and debugging.',
      'Velvet runs entirely locally in your browser (inside an isolated Web Worker) or in your terminal via Node.js. It requires no AI service, no account, and no paid backend.'
    ],
    example: `remember "world" as name\nrepeat 3 times\n  say "Hello, " + name\nend`
  },
  {
    id: 'getting-started',
    title: 'Getting Started & Your First Program',
    group: 'Introduction',
    summary: 'Write your first Velvet instructions in seconds.',
    body: [
      'Open Velvet Studio, type a greeting, and press Run (or Ctrl+Enter / Cmd+Enter). Every instruction sits on its own line. Lines beginning with # are comments for human readers.',
      'To see what the computer is thinking at every step, click Open Lens right inside Studio or Creative.'
    ],
    example: `# My first Velvet program\nremember "Ada" as learner\nsay "Welcome, " + learner`
  },
  {
    id: 'syntax-variations',
    title: 'Language Syntax & Supported English Variations',
    group: 'Language Core',
    summary: 'Deterministic sentence patterns, synonyms, and reserved words.',
    body: [
      'Velvet normalises lexed tokens into consistent AST instructions. Quoted text and identifiers are never altered. Velvet does not understand arbitrary unrestricted English — when an instruction is ambiguous or unsupported, it explains why and suggests valid phrasing.',
      'Supported equivalents include: "say / print / display / write", "remember X as Y / store X as Y / let Y be X", "set X to Y / change X to Y", "add N to X / increase X by N", "subtract N from X / decrease X by N".',
      'Reserved words: if, otherwise, else, end, repeat, while, until, for, each, every, define, function, return, break, continue, remember, store, save, keep, set, let, say, print, display, ask, and, or, not, true, false, yes, no, nothing, null, empty.'
    ],
    example: `remember 10 as score\nadd 5 to score\nincrease score by 5\nset score to score plus 5\ndisplay score`
  },
  {
    id: 'variables-types',
    title: 'Variables & Data Types',
    group: 'Language Core',
    summary: 'Numbers, text (strings), booleans, lists, and nothing.',
    body: [
      'Velvet supports five core types: number (integers and decimals like 42 or -3.5), text ("hello" or ‘hello’ or “hello”), boolean (true/yes and false/no), list ([1, 2, 3]), and nothing (nothing / null / empty).',
      'Type rules are strict and predictable: arithmetic (-, *, /, %, ^) requires numbers on both sides; "+" adds numbers, joins lists, or joins text when one side is text. Use to_number(...) and to_text(...) for explicit conversion.'
    ],
    example: `remember 42 as count\nremember "42" as label\nsay count + to_number(label)`
  },
  {
    id: 'arithmetic',
    title: 'Arithmetic & Precedence',
    group: 'Language Core',
    summary: 'English operators, mathematical symbols, and order of operations.',
    body: [
      'Both English words and symbols work interchangeably: plus (+), minus (-), multiplied by / times (*), divided by / over (/), modulo / mod (%), and to the power of / raised to (^).',
      'Precedence follows standard mathematics: parentheses first, then exponents, then unary +/-, then *, /, %, then +, -, then comparisons, then not, and, or.'
    ],
    example: `say 10 minus 2 * 3\nsay (10 minus 2) multiplied by 3\nsay 2 to the power of 5`
  },
  {
    id: 'conditions',
    title: 'Conditions & Logic',
    group: 'Control Flow',
    summary: 'if, otherwise if, otherwise, and logical operators.',
    body: [
      'Use "if <condition> ... end", optional "otherwise if <condition>", and optional "otherwise".',
      'Supported comparisons: is equal to / equals / ==, is not equal to / !=, is greater than / >, is less than / <, is at least / >=, is at most / <=, contains, is in, combined with and, or, not.'
    ],
    example: `remember 16 as age\nif age is greater than 15\n  say "Welcome!"\notherwise if age is at least 12\n  say "Almost there"\notherwise\n  say "Keep learning!"\nend`
  },
  {
    id: 'loops',
    title: 'Loops & Safety Limits',
    group: 'Control Flow',
    summary: 'repeat, while, repeat until, for each, count from ... to ..., break, continue.',
    body: [
      'Repeat a fixed count ("repeat 5 times"), repeat while a condition holds ("while x < 10"), count a numeric range ("count from 1 to 10 as i"), or visit every item in a list ("for each item in items").',
      'Use "break" (or "stop loop") to leave early, and "continue" (or "skip") to jump to the next step. Programs stop automatically after 100,000 steps per run to protect against infinite loops.'
    ],
    example: `count from 1 to 5 as i\n  if i == 3\n    continue\n  end\n  say i\nend`
  },
  {
    id: 'functions',
    title: 'Functions & Scope',
    group: 'Control Flow',
    summary: 'Reusable blocks with parameters, return values, and local scopes.',
    body: [
      'Define functions using "define name with param1, param2 ... end" (or "with a and b"). Return values using "return expr" (or "give back expr").',
      'Parameters live in a separate local scope for each call. Recursion is supported up to 120 nested calls.'
    ],
    example: `define square with number\n  return number multiplied by number\nend\nsay square(5)`
  },
  {
    id: 'lists',
    title: 'Lists & 1-Based Indexing',
    group: 'Data Structures',
    summary: 'Creating, reading, updating, searching, and sorting lists.',
    body: [
      'Velvet lists use 1-based indexing so "item 1 of fruits" (or fruits[1]) is the first element — matching everyday counting.',
      'Supported operations: add X to list, append X to list, remove X from list, remove item N from list, set item N of list to X, length of list, first item of list, last item of list, sorted(list), reversed(list), index_of(list, X), list contains X.'
    ],
    example: `remember ["apple", "banana", "orange"] as fruits\nadd "mango" to fruits\nsay item 1 of fruits\nsay sorted(fruits)`
  },
  {
    id: 'stdlib',
    title: 'Standard Library',
    group: 'Library',
    summary: 'Built-in math, random, text, list, time, colour, and collision functions.',
    body: [
      'Math: abs, round, floor, ceil, sqrt, pow, min, max, clamp, sin, cos, tan, atan2, pi.',
      'Random: random_number(min, max), random_decimal(), random_choice(list).',
      'Text: uppercase, lowercase, trim, length, contains, replace_text, split, join, starts_with, ends_with, to_text, to_number.',
      'Lists: sorted, reversed, range_list, sum_list, index_of. Time: current_year, current_month, current_day, current_hour, current_minute, current_second, timestamp_ms.',
      'Colours & Collisions: rgb, rgba, hsl, circles_collide, rects_collide.'
    ],
    example: `say uppercase("velvet")\nsay random_number(1, 10)\nsay sum_list(range_list(1, 5))`
  },
  {
    id: 'creative-graphics',
    title: 'Graphics, Animation & Interactivity',
    group: 'Creative',
    summary: 'Canvas coordinate system, shapes, colours, frames, and events.',
    body: [
      'The canvas coordinate origin (0, 0) is at the top-left corner; x increases to the right and y increases downward. Default size is 560 × 400.',
      'Commands: set canvas size to W by H, make the background C, clear canvas, set fill colour to C, set stroke colour to C, set stroke width to N, no fill, no stroke, draw a circle at x, y with radius r, draw a rectangle at x, y with width w and height h, draw a square at x, y with size s, draw a line from x1, y1 to x2, y2, draw a polygon with [[x1, y1], ...], draw text "Hi" at x, y, move by dx, dy, rotate by deg degrees, scale by sx, reset transform.',
      'Animations & events: every frame ... end (~30 FPS), when canvas is clicked ... end, when pointer moves ... end, when any key is pressed ... end, when key "a" is pressed ... end. Reactive variables: mouse_x, mouse_y, pointer_x, pointer_y, last_key, frame_count, elapsed_time.'
    ],
    example: `make the background black\nset the fill colour to pink\ndraw a circle at 280, 200 with radius 50`
  },
  {
    id: 'errors-lens',
    title: 'Errors & Velvet Lens',
    group: 'Tools',
    summary: 'Teacher-style diagnostics, Thought Mode, Memory Mode, and Time-Travel.',
    body: [
      'When an error happens, Velvet shows the category, exact line and column, plain-English explanation, why it matters, and an optional Apply Fix button (never applied automatically without your click).',
      'Velvet Lens records up to 1,500 execution steps per run. You can step forward and backward to see plain-English Thoughts, live Memory changes across scopes, output history, and canvas graphics at that exact moment.'
    ],
    example: `remember 10 as score\nadd 5 to score\nsay score`
  },
  {
    id: 'translations',
    title: 'Python & JavaScript Translation',
    group: 'Tools',
    summary: 'AST-based readable code generation and documented boundaries.',
    body: [
      'Velvet Lens translates your parsed AST (never naive regex replacement) into clean Python 3 and modern JavaScript, including 1-based list indexing helpers when needed.',
      'Browser-only Creative canvas commands and event loops have no built-in standard Python/Node console equivalent, so Velvet marks them clearly with explanatory notes rather than inventing misleading code.'
    ],
    example: `define double with n\n  return n * 2\nend\nsay double(21)`
  },
  {
    id: 'cli-installation',
    title: 'Velvet CLI & Installation',
    group: 'Deployment & CLI',
    summary: 'Run .vlt files and an interactive REPL from your terminal.',
    body: [
      'Requirements: Node.js 18 or newer on Windows, macOS, or Linux.',
      'Direct run without global install: node bin/velvet.js path/to/program.vlt (or node bin/velvet.js --repl for interactive mode).',
      'Optional local global link from the project folder: npm link, then run: velvet hello.vlt. Creative graphics commands are documented as browser-only and display a helpful message in the terminal instead of crashing.'
    ],
    example: `# Run in terminal:\n# node bin/velvet.js examples/hello.vlt\nsay "Hello from the Velvet CLI!"`
  },
  {
    id: 'offline-sharing',
    title: 'Offline Support, Storage & Sharing',
    group: 'Deployment & CLI',
    summary: 'Service worker caching, IndexedDB storage, .vlt files, and safe links.',
    body: [
      'After one online visit over HTTP/HTTPS, Velvet’s Service Worker caches the app shell, language engine, Academy lessons, examples, and documentation for offline use.',
      'Note: Opening index.html directly via file:// disables Service Workers and ES module workers in most browsers — serve via a local HTTP server (npm run serve) or static hosting like GitHub Pages.',
      'Projects are stored locally in IndexedDB (and preferences in localStorage). Clearing browser site data deletes locally saved projects; there is no cloud sync. Export .vlt files anytime to keep permanent backups.',
      'Shareable links (#share=...) encode your program directly in the URL fragment (up to 6,000 characters). Shared code is never executed automatically when opened.'
    ],
    example: `say "Offline-ready with velvet."`
  },
  {
    id: 'shortcuts-architecture-limits',
    title: 'Shortcuts, Architecture & Known Limitations',
    group: 'Reference',
    summary: 'Keyboard shortcuts, modular pipeline, and honest v0.1.0 boundaries.',
    body: [
      'Keyboard shortcuts: Ctrl/Cmd+K opens Command Palette; Ctrl/Cmd+Enter runs the program; Ctrl/Cmd+S saves the project; Ctrl/Cmd+/ toggles # comments on selected lines; Tab inserts spaces cleanly inside the editor; Escape closes dialogs.',
      'Pipeline: Source -> Lexer -> Token Normalisation & Parser -> AST -> Static Validator -> Isolated Interpreter / Trace -> Output & Canvas.',
      'Known limitations in v0.1.0: Velvet does not support unrestricted English outside documented grammar; time-travel history is capped at 1,500 steps; interactive frame events run live in Creative/Studio rather than offline time-travel replay; SVG export is not included because rendering uses raster HTML5 Canvas (PNG export is fully supported); browser programs have no filesystem or network access by design.',
      'Licence: MIT Licence. Contributions welcome — see CONTRIBUTING.md in the repository.'
    ],
    example: `say "velvet. v0.1.0"`
  }
];
