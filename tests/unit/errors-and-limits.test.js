import test from 'node:test';
import assert from 'node:assert/strict';
import { runVelvet, VelvetRuntime, VelvetError, CancelledError } from '../../src/core/index.js';

test('Undefined variable gives teacher-style guidance and Apply Fix metadata', async () => {
  await assert.rejects(
    () => runVelvet(`remember 10 as score\nsay scroe`),
    err => {
      assert.ok(err instanceof VelvetError);
      assert.equal(err.category, 'Missing Name');
      assert.equal(err.line, 2);
      assert.match(err.plainEnglish, /scroe/);
      assert.match(err.suggestion, /score/);
      assert.ok(err.fix);
      assert.equal(err.fix.replacement, 'say score');
      return true;
    }
  );
});

test('Misspelled keyword gives suggestion and fix', async () => {
  await assert.rejects(
    () => runVelvet(`remmeber 5 as x`),
    err => {
      assert.ok(err instanceof VelvetError);
      assert.match(err.plainEnglish, /remember/i);
      assert.ok(err.fix);
      return true;
    }
  );
});

test('Unclosed string, unclosed block, division by zero, list bounds, type mismatch', async () => {
  await assert.rejects(() => runVelvet(`say "hello`), err => err.category === 'Missing Quotation Mark');
  await assert.rejects(() => runVelvet(`if true\n  say 1`), err => err.category === 'Unclosed Block');
  await assert.rejects(() => runVelvet(`say 10 / 0`), err => err.category === 'Math Error');
  await assert.rejects(() => runVelvet(`remember [1, 2] as nums\nsay nums[5]`), err => err.category === 'List Position Error');
  await assert.rejects(() => runVelvet(`say "5" - 2`), err => err.category === 'Type Mismatch');
});

test('Break or return outside valid context caught statically', async () => {
  await assert.rejects(() => runVelvet(`break`), err => err.category === 'Control Flow Error');
  await assert.rejects(() => runVelvet(`return 5`), err => err.category === 'Control Flow Error');
});

test('Infinite loop and recursion limits stop execution safely', async () => {
  await assert.rejects(
    () => runVelvet(`while true\n  remember 1 as x\nend`, { limits: { maxSteps: 200 } }),
    err => err.category === 'Safety Limit'
  );

  await assert.rejects(
    () => runVelvet(`define bomb with n\n  return bomb(n + 1)\nend\nsay bomb(1)`, { limits: { maxRecursion: 15 } }),
    err => err.category === 'Safety Limit'
  );
});

test('Output limit stops excessive printing', async () => {
  await assert.rejects(
    () => runVelvet(`repeat 50 times\n  say "spam"\nend`, { limits: { maxOutputLines: 10 } }),
    err => err.category === 'Safety Limit'
  );
});

test('Cancellation interrupts execution reliably', async () => {
  const runtime = new VelvetRuntime(`while true\n  remember 1 as x\nend`, { limits: { maxSteps: 1000000 } });
  setTimeout(() => runtime.cancel(), 5);
  await assert.rejects(() => runtime.run(), err => err instanceof CancelledError);
});
