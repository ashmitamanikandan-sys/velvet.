/**
 * Velvet Language Grammar & Reference Metadata
 * Single source of truth used by Parser, Studio Autocomplete, and Documentation.
 */

export const RESERVED_WORDS = new Set([
  'if',
  'otherwise',
  'else',
  'end',
  'repeat',
  'while',
  'until',
  'for',
  'each',
  'every',
  'define',
  'function',
  'return',
  'break',
  'continue',
  'remember',
  'store',
  'save',
  'keep',
  'set',
  'let',
  'say',
  'print',
  'display',
  'ask',
  'and',
  'or',
  'not',
  'true',
  'false',
  'yes',
  'no',
  'nothing',
  'null',
  'empty'
]);

export const KEYWORD_SUGGESTIONS = [
  { label: 'remember ... as ...', insertText: 'remember 0 as name', category: 'Variables', detail: 'Create a new variable' },
  { label: 'set ... to ...', insertText: 'set name to ', category: 'Variables', detail: 'Update an existing variable' },
  { label: 'let ... be ...', insertText: 'let name be ', category: 'Variables', detail: 'Create or update a variable' },
  { label: 'add ... to ...', insertText: 'add 1 to ', category: 'Variables & Lists', detail: 'Add a number or append to a list' },
  { label: 'increase ... by ...', insertText: 'increase name by 1', category: 'Variables', detail: 'Increase a number variable' },
  { label: 'decrease ... by ...', insertText: 'decrease name by 1', category: 'Variables', detail: 'Decrease a number variable' },
  { label: 'say ...', insertText: 'say ""', category: 'Output', detail: 'Display a message or value' },
  { label: 'ask ... as ...', insertText: 'ask "What is your name?" as name', category: 'Input', detail: 'Ask the user for input' },
  { label: 'if ... end', insertText: 'if condition\n  \nend', category: 'Conditions', detail: 'Run code when a condition is true' },
  { label: 'otherwise', insertText: 'otherwise', category: 'Conditions', detail: 'Fallback branch inside an if block' },
  { label: 'otherwise if ...', insertText: 'otherwise if condition', category: 'Conditions', detail: 'Additional conditional branch' },
  { label: 'repeat ... times', insertText: 'repeat 5 times\n  \nend', category: 'Loops', detail: 'Repeat a block a set number of times' },
  { label: 'while ... end', insertText: 'while condition\n  \nend', category: 'Loops', detail: 'Repeat while a condition stays true' },
  { label: 'for each ... in ...', insertText: 'for each item in items\n  say item\nend', category: 'Loops', detail: 'Visit every item in a list' },
  { label: 'count from ... to ...', insertText: 'count from 1 to 5 as i\n  say i\nend', category: 'Loops', detail: 'Count across a range of numbers' },
  { label: 'define ... with ...', insertText: 'define greet with name\n  say "Hello, " + name\nend', category: 'Functions', detail: 'Create a reusable function' },
  { label: 'return ...', insertText: 'return ', category: 'Functions', detail: 'Send a result back from a function' },
  { label: 'make the background ...', insertText: 'make the background "black"', category: 'Creative', detail: 'Fill the canvas background' },
  { label: 'set the fill colour to ...', insertText: 'set the fill colour to "pink"', category: 'Creative', detail: 'Choose shape fill colour' },
  { label: 'set the stroke colour to ...', insertText: 'set the stroke colour to "ivory"', category: 'Creative', detail: 'Choose outline colour' },
  { label: 'draw a circle at ..., ... with radius ...', insertText: 'draw a circle at 200, 200 with radius 50', category: 'Creative', detail: 'Draw a circle on the canvas' },
  { label: 'draw a rectangle at ..., ... with width ... and height ...', insertText: 'draw a rectangle at 100, 100 with width 120 and height 80', category: 'Creative', detail: 'Draw a rectangle on the canvas' },
  { label: 'draw a line from ..., ... to ..., ...', insertText: 'draw a line from 50, 50 to 250, 250', category: 'Creative', detail: 'Draw a straight line' },
  { label: 'draw text ... at ..., ...', insertText: 'draw text "Hello" at 100, 100', category: 'Creative', detail: 'Draw text on the canvas' },
  { label: 'every frame ... end', insertText: 'every frame\n  \nend', category: 'Animation', detail: 'Run animation updates each frame' },
  { label: 'when canvas is clicked ... end', insertText: 'when canvas is clicked\n  \nend', category: 'Interactivity', detail: 'Respond when the canvas is clicked' },
  { label: 'when any key is pressed ... end', insertText: 'when any key is pressed\n  \nend', category: 'Interactivity', detail: 'Respond when a key is pressed' }
];

export const STDLIB_SIGNATURES = [
  'abs(x)', 'round(x)', 'floor(x)', 'ceil(x)', 'sqrt(x)', 'pow(base, exp)',
  'min(a, b, ...)', 'max(a, b, ...)', 'clamp(x, low, high)',
  'sin(deg)', 'cos(deg)', 'tan(deg)', 'atan2(y, x)', 'pi()',
  'random_number(min, max)', 'random_decimal()', 'random_choice(list)',
  'uppercase(text)', 'lowercase(text)', 'trim(text)', 'length(value)',
  'contains(haystack, needle)', 'replace_text(text, old, new)',
  'split(text, separator)', 'join(list, separator)',
  'starts_with(text, prefix)', 'ends_with(text, suffix)',
  'to_text(value)', 'to_number(value)',
  'sorted(list)', 'reversed(list)', 'range_list(start, end)',
  'sum_list(list)', 'index_of(list, item)',
  'current_year()', 'current_month()', 'current_day()',
  'current_hour()', 'current_minute()', 'current_second()', 'timestamp_ms()',
  'rgb(r, g, b)', 'rgba(r, g, b, a)', 'hsl(h, s, l)',
  'circles_collide(x1, y1, r1, x2, y2, r2)',
  'rects_collide(x1, y1, w1, h1, x2, y2, w2, h2)'
];

export const GRAMMAR_SYNONYMS = {
  output: ['say <expr>', 'print <expr>', 'display <expr>', 'write <expr>'],
  declaration: ['remember <expr> as <name>', 'store <expr> as <name>', 'save <expr> as <name>', 'keep <expr> as <name>', 'let <name> be <expr>'],
  assignment: ['set <name> to <expr>', 'change <name> to <expr>', 'make <name> equal to <expr>', 'let <name> be <expr>'],
  increment: ['add <expr> to <name>', 'increase <name> by <expr>', 'increment <name> by <expr>'],
  decrement: ['subtract <expr> from <name>', 'take <expr> from <name>', 'decrease <name> by <expr>', 'reduce <name> by <expr>'],
  comparison: [
    'is equal to / equals / is / ==',
    'is not equal to / does not equal / is not / !=',
    'is greater than / is more than / is bigger than / >',
    'is less than / is smaller than / <',
    'is greater than or equal to / is at least / >=',
    'is less than or equal to / is at most / <='
  ],
  arithmetic: [
    'plus / +',
    'minus / -',
    'multiplied by / times / *',
    'divided by / over / /',
    'modulo / mod / %',
    'to the power of / raised to / ^'
  ]
};
