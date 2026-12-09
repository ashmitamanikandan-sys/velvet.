import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { runVelvet, translateVelvet } from '../../src/core/index.js';

test('Execution trace records steps, thought explanations, memory diffs, output and graphics', async () => {
  const src = `
remember 10 as score
add 5 to score
say score
make the background black
draw a circle at 100, 100 with radius 25
`;
  const res = await runVelvet(src);
  assert.ok(res.trace.length >= 5);

  const step1 = res.trace[0];
  assert.equal(step1.line, 2);
  assert.match(step1.thought, /score/);
  assert.equal(step1.scopes[0].entries[0].status, 'new');
  assert.equal(step1.output.length, 0);

  const step2 = res.trace[1];
  assert.equal(step2.line, 3);
  const scoreVar = step2.scopes[0].entries.find(e => e.name === 'score');
  assert.equal(scoreVar.status, 'changed');
  assert.equal(scoreVar.previousValue, '10');
  assert.equal(scoreVar.value, 15);

  const step3 = res.trace[2];
  assert.deepEqual(step3.output, ['15']);

  const step5 = res.trace[4];
  assert.equal(step5.graphicsCommands.length, 2);
  // Step 2 had 0 graphics commands — time travel backward sees 0!
  assert.equal(step2.graphicsCommands.length, 0);
});

test('Deterministic replay with recorded input and random values', async () => {
  const src = `
ask "Number?" as guess
remember random_number(1, 100) as roll
say guess + ":" + roll
`;
  const first = await runVelvet(src, { onInput: async () => '7' });
  const replay = await runVelvet(src, {
    presetInputs: first.inputLog,
    presetRandoms: first.randomLog
  });
  assert.deepEqual(replay.output, first.output);
});

test('Trace honors maxTraceSteps bound', async () => {
  const res = await runVelvet(`repeat 50 times\n  remember 1 as x\nend`, { limits: { maxTraceSteps: 10 } });
  assert.equal(res.trace.length, 10);
  assert.equal(res.traceTruncated, true);
});

test('Python and JavaScript translators produce runnable equivalent code', async () => {
  const src = `
remember 10 as score
add 5 to score
remember ["apple", "banana"] as fruits
add "mango" to fruits
say item 1 of fruits
define square with n
  return n * n
end
say square(4)
if score > 12
  say "High: " + score
end
for each f in fruits
  say f
end
`;
  const velvetRes = await runVelvet(src);
  const py = translateVelvet(src, 'python');
  const js = translateVelvet(src, 'javascript');

  assert.equal(py.supported, true);
  assert.equal(js.supported, true);

  // Execute translated JS with Node
  const jsOut = execFileSync(process.execPath, ['-e', js.code], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/);
  assert.deepEqual(jsOut, velvetRes.output);

  // Execute translated Python with Python 3
  const pyOut = execFileSync('python', ['-c', py.code], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/);
  assert.deepEqual(pyOut, velvetRes.output);
});

test('Translator marks Creative graphics as unsupported with explicit notes', () => {
  const src = `make the background black\ndraw a circle at 100, 100 with radius 40`;
  const py = translateVelvet(src, 'python');
  const js = translateVelvet(src, 'javascript');
  assert.equal(py.supported, false);
  assert.equal(js.supported, false);
  assert.ok(py.unsupportedFeatures.length >= 2);
  assert.ok(js.unsupportedFeatures.length >= 2);
});
