import test from 'node:test';
import assert from 'node:assert/strict';
import { runVelvet, parse, tokenize, VelvetError, formatVelvetCode } from '../../src/core/index.js';

test('Lexer preserves quoted strings and ignores # comments', async () => {
  const src = `# Greeting program
remember "say hello # not a comment" as msg
say msg # trailing comment`;
  const res = await runVelvet(src);
  assert.deepEqual(res.output, ['say hello # not a comment']);
});

test('Lexer supports both straight and curly quotation marks', async () => {
  const res = await runVelvet(`remember “world” as name\nsay “Hello, ” + name`);
  assert.deepEqual(res.output, ['Hello, world']);
});

test('Natural-language variable declaration and update aliases are equivalent', async () => {
  const p1 = await runVelvet(`remember 10 as score\nadd 5 to score\nsay score`);
  const p2 = await runVelvet(`set score to 0\nset score to 10\nincrease score by 5\nsay score`).catch(() => null);
  const p2Valid = await runVelvet(`let score be 10\nincrease score by 5\ndisplay score`);
  const p3 = await runVelvet(`remember 10 as score\nset score to score plus 5\nprint score`);
  assert.equal(p2, null); // set before creation fails cleanly
  assert.deepEqual(p1.output, ['15']);
  assert.deepEqual(p2Valid.output, ['15']);
  assert.deepEqual(p3.output, ['15']);
});

test('Arithmetic precedence, English operators, modulus, exponentiation, negatives, decimals', async () => {
  const res = await runVelvet(`
say 5 plus 3
say 10 minus 2 * 3
say (10 minus 2) multiplied by 3
say 20 divided by 5
say 17 modulo 5
say 2 to the power of 4
say -3.5 + 5
`);
  assert.deepEqual(res.output, ['8', '4', '24', '4', '2', '16', '1.5']);
});

test('Conditions: if, otherwise if, otherwise, logical AND/OR/NOT', async () => {
  const src = `
remember 16 as age
remember true as has_ticket
if age is greater than 15 and has_ticket
  say "Welcome!"
otherwise if age is at least 10
  say "Almost there"
otherwise
  say "Keep learning!"
end
if not false
  say "Logic works"
end
`;
  const res = await runVelvet(src);
  assert.deepEqual(res.output, ['Welcome!', 'Logic works']);
});

test('Loops: repeat, while, for each, count, break, continue', async () => {
  const src = `
repeat 3 times
  say "hi"
end
remember 0 as n
while n < 5
  add 1 to n
  if n == 2
    continue
  end
  if n == 4
    break
  end
  say n
end
remember ["apple", "banana"] as fruits
add "mango" to fruits
for each fruit in fruits
  say fruit
end
count from 1 to 3 as i
  say i
end
`;
  const res = await runVelvet(src);
  assert.deepEqual(res.output, ['hi', 'hi', 'hi', '1', '3', 'apple', 'banana', 'mango', '1', '2', '3']);
});

test('Functions: definition, multiple params, local scope, nested calls, recursion', async () => {
  const src = `
define square with number
  return number multiplied by number
end

define add_squares with a and b
  return square(a) plus square(b)
end

define factorial with n
  if n <= 1
    return 1
  end
  return n * factorial(n - 1)
end

say square(5)
say add_squares(3, 4)
say factorial(5)
`;
  const res = await runVelvet(src);
  assert.deepEqual(res.output, ['25', '25', '120']);
});

test('Lists: 1-based indexing, length, update, remove, sort, search', async () => {
  const src = `
remember ["pear", "apple", "orange"] as fruits
say item 1 of fruits
say fruits[2]
set item 1 of fruits to "mango"
remove "orange" from fruits
add "banana" to fruits
say length of fruits
say sorted(fruits)
say index_of(fruits, "banana")
say fruits contains "apple"
`;
  const res = await runVelvet(src);
  assert.deepEqual(res.output, ['pear', 'apple', '3', '["apple", "banana", "mango"]', '3', 'true']);
});

test('User input via ask records and interpolates cleanly', async () => {
  const res = await runVelvet(
    `ask "What is your name?" as name\nsay "Hello, " + name`,
    { onInput: async () => 'Ada' }
  );
  assert.deepEqual(res.output, ['Hello, Ada']);
  assert.deepEqual(res.inputLog, ['Ada']);
});

test('Graphics commands parse and emit structured canvas commands', async () => {
  const res = await runVelvet(`
set canvas size to 400 by 300
make the background black
set the fill colour to pink
draw a circle at 100, 100 with radius 40
draw a rectangle at 10, 20 with width 50 and height 30
draw a line from 0, 0 to 100, 100
draw text "Art" at 50, 50
`);
  assert.equal(res.canvasState.width, 400);
  assert.equal(res.canvasState.height, 300);
  assert.equal(res.canvasState.background, 'black');
  assert.equal(res.canvasState.fill, 'pink');
  assert.equal(res.graphicsCommands.length, 7);
});

test('Formatter formats nested blocks deterministically', () => {
  const messy = `remember 1 as x\nif x == 1\nsay "one"\notherwise\nsay "other"\nend`;
  const formatted = formatVelvetCode(messy);
  assert.equal(
    formatted,
    `remember 1 as x\nif x == 1\n  say "one"\notherwise\n  say "other"\nend`
  );
});

test('Tokenizer and AST work cleanly without eval', () => {
  const tokens = tokenize('remember 42 as answer');
  assert.equal(tokens[0].value, 'remember');
  const ast = parse('remember 42 as answer');
  assert.equal(ast.body[0].type, 'DeclareStatement');
});
