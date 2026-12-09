import { VelvetRuntime, CancelledError, VelvetError } from '../core/index.js';

let currentRuntime = null;
let pendingInputResolve = null;

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'run') {
    currentRuntime = null;
    pendingInputResolve = null;

    const runtime = new VelvetRuntime(msg.source, {
      limits: msg.limits,
      recordTrace: msg.recordTrace !== false,
      presetInputs: msg.presetInputs || null,
      presetRandoms: msg.presetRandoms || null,
      onOutput: (line) => {
        self.postMessage({ type: 'output', runId: msg.runId, text: line });
      },
      onInput: (promptText) => {
        return new Promise((resolve) => {
          pendingInputResolve = resolve;
          self.postMessage({ type: 'ask', runId: msg.runId, prompt: promptText });
        });
      }
    });

    currentRuntime = runtime;

    try {
      const result = await runtime.run();
      self.postMessage({
        type: 'complete',
        runId: msg.runId,
        result
      });
    } catch (err) {
      if (err instanceof CancelledError) {
        self.postMessage({ type: 'cancelled', runId: msg.runId });
      } else if (err instanceof VelvetError) {
        self.postMessage({ type: 'error', runId: msg.runId, error: err.toJSON() });
      } else {
        self.postMessage({
          type: 'error',
          runId: msg.runId,
          error: {
            category: 'Runtime Error',
            line: 1,
            column: 1,
            plainEnglish: err?.message || 'An unexpected error occurred.',
            reason: 'The program encountered an unexpected runtime condition.',
            suggestion: 'Check your instructions and try again.',
            education: 'Structured error checks help keep programs predictable.'
          }
        });
      }
    }
    return;
  }

  if (msg.type === 'input_reply') {
    if (pendingInputResolve) {
      const resolve = pendingInputResolve;
      pendingInputResolve = null;
      resolve(msg.value ?? '');
    }
    return;
  }

  if (msg.type === 'cancel') {
    if (currentRuntime) currentRuntime.cancel();
    if (pendingInputResolve) {
      const resolve = pendingInputResolve;
      pendingInputResolve = null;
      resolve('');
    }
    return;
  }

  if (msg.type === 'frame' && currentRuntime) {
    try {
      const delta = await currentRuntime.dispatchFrame(msg.frameCount, msg.elapsedSeconds);
      if (delta) {
        self.postMessage({ type: 'frame_result', runId: msg.runId, delta });
      }
    } catch (err) {
      self.postMessage({
        type: 'error',
        runId: msg.runId,
        error: err instanceof VelvetError ? err.toJSON() : {
          category: 'Animation Error',
          line: 1,
          plainEnglish: err?.message || 'Error during animation frame.'
        }
      });
    }
    return;
  }

  if (msg.type === 'event' && currentRuntime) {
    try {
      const delta = await currentRuntime.dispatchEvent(msg.eventType, msg.payload || {});
      if (delta) {
        self.postMessage({ type: 'event_result', runId: msg.runId, delta });
      }
    } catch (err) {
      self.postMessage({
        type: 'error',
        runId: msg.runId,
        error: err instanceof VelvetError ? err.toJSON() : {
          category: 'Event Error',
          line: 1,
          plainEnglish: err?.message || 'Error handling canvas event.'
        }
      });
    }
  }
};
