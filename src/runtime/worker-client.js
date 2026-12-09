import { VelvetRuntime, CancelledError, VelvetError } from '../core/index.js';

/**
 * Manages isolated Web Worker execution in browsers, with clean fallback
 * to in-process VelvetRuntime if Web Workers are unavailable.
 */
export class VelvetRunner {
  constructor() {
    this.worker = null;
    this.runCounter = 0;
    this.activeRunId = 0;
    this.fallbackRuntime = null;
    this.isRunning = false;
    this.hasEventLoop = false;
    this.frameTimer = null;
    this.frameCount = 0;
    this.startTime = 0;
    this.pressedKeys = new Set();
    this.handlers = {};
  }

  stop() {
    this.isRunning = false;
    this.hasEventLoop = false;
    if (this.frameTimer) {
      cancelAnimationFrame(this.frameTimer);
      this.frameTimer = null;
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.fallbackRuntime) {
      this.fallbackRuntime.cancel();
      this.fallbackRuntime = null;
    }
  }

  run(source, options = {}) {
    this.stop();
    const runId = ++this.runCounter;
    this.activeRunId = runId;
    this.isRunning = true;
    this.handlers = options;

    if (typeof Worker !== 'undefined') {
      return this.runInWorker(runId, source, options);
    }
    return this.runDirect(runId, source, options);
  }

  runInWorker(runId, source, options) {
    return new Promise((resolve, reject) => {
      const workerUrl = new URL('./velvet-worker.js', import.meta.url);
      const worker = new Worker(workerUrl, { type: 'module' });
      this.worker = worker;

      worker.onmessage = (event) => {
        if (this.activeRunId !== runId) return;
        const msg = event.data;

        if (msg.type === 'output') {
          options.onOutput?.(msg.text);
        } else if (msg.type === 'ask') {
          Promise.resolve(options.onInput ? options.onInput(msg.prompt) : '').then((val) => {
            if (this.activeRunId === runId && this.worker) {
              this.worker.postMessage({ type: 'input_reply', runId, value: val });
            }
          });
        } else if (msg.type === 'complete') {
          this.hasEventLoop = Boolean(msg.result?.hasEventHandlers);
          if (!this.hasEventLoop) {
            this.isRunning = false;
          } else {
            this.startFrameLoop(runId, options);
          }
          resolve(msg.result);
        } else if (msg.type === 'frame_result' || msg.type === 'event_result') {
          options.onGraphicsDelta?.(msg.delta);
        } else if (msg.type === 'cancelled') {
          this.isRunning = false;
          this.hasEventLoop = false;
          reject(new CancelledError());
        } else if (msg.type === 'error') {
          this.isRunning = false;
          this.hasEventLoop = false;
          reject(new VelvetError(msg.error));
        }
      };

      worker.onerror = (err) => {
        if (this.activeRunId !== runId) return;
        this.isRunning = false;
        reject(new VelvetError({
          category: 'Execution Error',
          line: 1,
          plainEnglish: err?.message || 'The execution worker stopped unexpectedly.',
          reason: 'Browser worker failed to start or encountered an error.'
        }));
      };

      worker.postMessage({
        type: 'run',
        runId,
        source,
        limits: options.limits,
        recordTrace: options.recordTrace !== false,
        presetInputs: options.presetInputs || null,
        presetRandoms: options.presetRandoms || null
      });
    });
  }

  async runDirect(runId, source, options) {
    const runtime = new VelvetRuntime(source, {
      limits: options.limits,
      recordTrace: options.recordTrace !== false,
      presetInputs: options.presetInputs,
      presetRandoms: options.presetRandoms,
      onOutput: options.onOutput,
      onInput: options.onInput
    });
    this.fallbackRuntime = runtime;
    try {
      const result = await runtime.run();
      this.hasEventLoop = Boolean(result.hasEventHandlers);
      if (!this.hasEventLoop) this.isRunning = false;
      else this.startFrameLoop(runId, options);
      return result;
    } catch (err) {
      this.isRunning = false;
      throw err;
    }
  }

  startFrameLoop(runId, options) {
    this.frameCount = 0;
    this.startTime = performance.now();
    let lastFrameTime = 0;
    const minInterval = 1000 / 30; // 30 FPS steady creative animation

    const tick = async (now) => {
      if (!this.hasEventLoop || this.activeRunId !== runId) return;
      if (now - lastFrameTime >= minInterval) {
        lastFrameTime = now;
        this.frameCount++;
        const elapsed = (now - this.startTime) / 1000;
        if (this.worker) {
          this.worker.postMessage({
            type: 'frame',
            runId,
            frameCount: this.frameCount,
            elapsedSeconds: elapsed
          });
        } else if (this.fallbackRuntime) {
          const delta = await this.fallbackRuntime.dispatchFrame(this.frameCount, elapsed);
          if (delta) options.onGraphicsDelta?.(delta);
        }
      }
      this.frameTimer = requestAnimationFrame(tick);
    };
    this.frameTimer = requestAnimationFrame(tick);
  }

  async dispatchCanvasEvent(eventType, payload = {}) {
    if (!this.hasEventLoop) return;
    if (eventType === 'key' && payload.key) {
      this.pressedKeys.add(payload.key);
    }
    const enriched = {
      ...payload,
      keysPressed: [...this.pressedKeys]
    };
    if (this.worker) {
      this.worker.postMessage({
        type: 'event',
        runId: this.activeRunId,
        eventType,
        payload: enriched
      });
    } else if (this.fallbackRuntime) {
      const delta = await this.fallbackRuntime.dispatchEvent(eventType, enriched);
      if (delta) this.handlers.onGraphicsDelta?.(delta);
    }
  }

  releaseKey(key) {
    this.pressedKeys.delete(key);
  }
}
