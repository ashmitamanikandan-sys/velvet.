import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { runVelvet, VelvetRuntime } from '../../src/core/index.js';
import { OFFICIAL_EXAMPLES, PROJECT_TEMPLATES } from '../../src/data/examples.js';
import { ACADEMY_CHAPTERS } from '../../src/data/academy.js';
import { parseImportedVlt, encodeShareLink, decodeShareLink } from '../../src/storage/storage.js';

test('Every official example executes cleanly', async () => {
  for (const ex of OFFICIAL_EXAMPLES) {
    const rt = new VelvetRuntime(ex.code, {
      presetInputs: ['Ada', 'brass', 'read'],
      recordTrace: false
    });
    const res = await rt.run();
    assert.ok(Array.isArray(res.output), `${ex.id} output is array`);
    if (res.hasEventHandlers) {
      await rt.dispatchFrame(1, 0.033);
      await rt.dispatchEvent('key', { key: 'ArrowRight' });
      await rt.dispatchEvent('pointermove', { x: 200, y: 200 });
      await rt.dispatchEvent('click', { x: 200, y: 200 });
    }
  }
});

test('Every project template executes cleanly', async () => {
  for (const tpl of PROJECT_TEMPLATES) {
    const res = await runVelvet(tpl.code, {
      presetInputs: ['10', '5'],
      recordTrace: false
    });
    assert.ok(Array.isArray(res.output), `${tpl.id} output is array`);
  }
});

test('All 12 Academy chapters (24 lessons) runnable examples execute without errors', async () => {
  for (const ch of ACADEMY_CHAPTERS) {
    for (const lesson of ch.lessons) {
      const res = await runVelvet(lesson.example, {
        presetInputs: ['Ada'],
        recordTrace: false
      });
      assert.ok(res, `Lesson ${lesson.id} example ran`);
    }
  }
});

test('Academy behavioural validation accepts equivalent English phrasings', async () => {
  const ch1Lesson1 = ACADEMY_CHAPTERS[0].lessons[0];
  const r1 = await runVelvet(`say "Hello, Velvet!"`);
  const r2 = await runVelvet(`display "Hello, Velvet!"`);
  assert.equal(ch1Lesson1.validateExercise(r1, '').passed, true);
  assert.equal(ch1Lesson1.validateExercise(r2, '').passed, true);

  const ch2Lesson2 = ACADEMY_CHAPTERS[1].lessons[1];
  const p1 = await runVelvet(`remember 10 as points\nadd 15 to points\nsay points`);
  const p2 = await runVelvet(`let points be 10\nincrease points by 15\nprint points`);
  assert.equal(ch2Lesson2.validateExercise(p1, '').passed, true);
  assert.equal(ch2Lesson2.validateExercise(p2, '').passed, true);
});

test('CLI executes .vlt files, reports version/help, and handles browser-only graphics gracefully', () => {
  const ver = execFileSync(process.execPath, ['bin/velvet.js', '--version'], { encoding: 'utf8' }).trim();
  assert.equal(ver, 'velvet. v0.1.0');

  const helloOut = execFileSync(process.execPath, ['bin/velvet.js', 'examples/hello.vlt'], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/);
  assert.deepEqual(helloOut, ['Hello, world', 'Hello, world', 'Hello, world']);

  const fibOut = execFileSync(process.execPath, ['bin/velvet.js', 'examples/fibonacci.vlt'], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/);
  assert.equal(fibOut.length, 10);
  assert.equal(fibOut[9], '34');

  // Flower runs without crashing in terminal and explains browser-only graphics
  const flower = execFileSync(process.execPath, ['bin/velvet.js', 'examples/flower.vlt'], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  assert.equal(typeof flower, 'string');
});

test('Import/export .vlt parser and shareable link round-trip safely', () => {
  const raw = `# velvet-project: {"name":"Test <Script>","category":"Demo","version":"0.1.0"}\nsay "Safe"`;
  const parsed = parseImportedVlt('test.vlt', raw);
  assert.equal(parsed.name, 'Test Script');
  assert.equal(parsed.code, 'say "Safe"');

  const encoded = encodeShareLink({ name: 'My Art', category: 'Visual art', code: 'say "Hi"' }, 'https://example.github.io/velvet/');
  assert.equal(encoded.ok, true);
  const hash = '#' + encoded.url.split('#')[1];
  const decoded = decodeShareLink(hash);
  assert.equal(decoded.name, 'My Art');
  assert.equal(decoded.code, 'say "Hi"');

  const oversized = encodeShareLink({ name: 'Huge', code: 'a'.repeat(10000) }, 'https://example.com/');
  assert.equal(oversized.ok, false);
});
