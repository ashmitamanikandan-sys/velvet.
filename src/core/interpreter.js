import { parse, NAMED_COLORS } from './parser.js';
import { validateAST } from './validator.js';
import { Diagnostics } from './errors.js';
import {
  createStdlib,
  velvetTypeOf,
  formatVelvetValue,
  cloneVelvetValue,
  isTruthy,
  velvetEquals
} from './stdlib.js';

const DEFAULT_LIMITS = {
  maxSteps: 100000,
  maxRecursion: 120,
  maxOutputLines: 2000,
  maxListSize: 10000,
  maxTraceSteps: 1500,
  maxGraphicsCommands: 10000
};

class BreakSignal {}
class ContinueSignal {}
class ReturnSignal {
  constructor(value) {
    this.value = value;
  }
}
export class CancelledError extends Error {
  constructor() {
    super('Execution was stopped.');
    this.name = 'CancelledError';
  }
}

class Scope {
  constructor(name, parent = null) {
    this.name = name;
    this.parent = parent;
    this.vars = new Map();
  }

  hasLocal(name) {
    return this.vars.has(name);
  }

  has(name) {
    if (this.vars.has(name)) return true;
    return this.parent ? this.parent.has(name) : false;
  }

  get(name) {
    if (this.vars.has(name)) return this.vars.get(name);
    if (this.parent) return this.parent.get(name);
    return undefined;
  }

  define(name, value) {
    this.vars.set(name, value);
  }

  assign(name, value) {
    if (this.vars.has(name)) {
      this.vars.set(name, value);
      return true;
    }
    if (this.parent && this.parent.assign(name, value)) {
      return true;
    }
    return false;
  }

  allNames() {
    const names = new Set(this.vars.keys());
    if (this.parent) {
      for (const n of this.parent.allNames()) names.add(n);
    }
    return [...names];
  }
}

export class VelvetRuntime {
  constructor(source, options = {}) {
    this.source = source;
    this.limits = { ...DEFAULT_LIMITS, ...(options.limits || {}) };
    this.onOutput = options.onOutput || (() => {});
    this.onInput = options.onInput || null;
    this.onGraphics = options.onGraphics || (() => {});
    this.recordTrace = options.recordTrace !== false;
    this.seedRandom = options.randomSeed ?? null;
    this.recordedInputs = Array.isArray(options.presetInputs) ? [...options.presetInputs] : null;
    this.recordedRandoms = Array.isArray(options.presetRandoms) ? [...options.presetRandoms] : null;

    this.cancelled = false;
    this.steps = 0;
    this.recursionDepth = 0;
    this.output = [];
    this.graphicsCommands = [];
    this.canvasState = {
      width: 560,
      height: 400,
      background: '#140F13',
      fill: '#C995AA',
      stroke: '#F2E8DA',
      strokeWidth: 2,
      useFill: true,
      useStroke: true
    };
    this.trace = [];
    this.traceTruncated = false;
    this.prevScopeSnapshot = new Map();
    this.inputLog = [];
    this.randomLog = [];
    this.eventHandlers = {
      frame: [],
      click: [],
      key: [],
      pointermove: []
    };
    this.functions = new Map();
    this.globalScope = new Scope('Global', null);
    this.runtimeContext = {
      mouse_x: 0,
      mouse_y: 0,
      pointer_x: 0,
      pointer_y: 0,
      canvas_width: 560,
      canvas_height: 400,
      frame_count: 0,
      elapsed_time: 0,
      last_key: '',
      keys_pressed: []
    };

    let rngState = typeof this.seedRandom === 'number' ? this.seedRandom : null;
    const nextRandom = () => {
      if (this.recordedRandoms && this.randomLog.length < this.recordedRandoms.length) {
        const val = this.recordedRandoms[this.randomLog.length];
        this.randomLog.push(val);
        return val;
      }
      let val;
      if (rngState !== null) {
        rngState = (rngState * 1664525 + 1013904223) % 4294967296;
        val = rngState / 4294967296;
      } else {
        val = Math.random();
      }
      this.randomLog.push(val);
      return val;
    };

    this.stdlib = createStdlib({
      getRandom: nextRandom,
      maxListSize: this.limits.maxListSize
    });
  }

  cancel() {
    this.cancelled = true;
  }

  async checkSafe(line) {
    if (this.cancelled) {
      throw new CancelledError();
    }
    this.steps++;
    if (this.steps > this.limits.maxSteps) {
      throw Diagnostics.safetyLimit('steps', this.limits.maxSteps, line, this.source);
    }
    if (this.steps % 500 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (this.cancelled) {
        throw new CancelledError();
      }
    }
  }

  async run() {
    const ast = parse(this.source);
    validateAST(ast, this.source);
    this.syncRuntimeBuiltins();

    // Pre-register top-level functions so calls can appear anywhere
    for (const stmt of ast.body) {
      if (stmt.type === 'FunctionDeclaration') {
        this.functions.set(stmt.name, stmt);
      }
    }

    await this.executeBlock(ast.body, this.globalScope);

    return {
      output: [...this.output],
      trace: this.trace,
      traceTruncated: this.traceTruncated,
      maxTraceSteps: this.limits.maxTraceSteps,
      graphicsCommands: [...this.graphicsCommands],
      canvasState: { ...this.canvasState },
      variables: this.serializeScope(this.globalScope),
      hasEventHandlers: this.hasEventHandlers(),
      inputLog: [...this.inputLog],
      randomLog: [...this.randomLog]
    };
  }

  hasEventHandlers() {
    return (
      this.eventHandlers.frame.length > 0 ||
      this.eventHandlers.click.length > 0 ||
      this.eventHandlers.key.length > 0 ||
      this.eventHandlers.pointermove.length > 0
    );
  }

  syncRuntimeBuiltins() {
    this.runtimeContext.canvas_width = this.canvasState.width;
    this.runtimeContext.canvas_height = this.canvasState.height;
    for (const [k, v] of Object.entries(this.runtimeContext)) {
      if (!this.globalScope.hasLocal(k)) {
        this.globalScope.define(k, v);
      } else {
        this.globalScope.define(k, v);
      }
    }
  }

  async dispatchFrame(frameCount, elapsedSeconds) {
    if (this.cancelled || this.eventHandlers.frame.length === 0) return null;
    this.steps = 0; // per-frame step budget
    this.runtimeContext.frame_count = frameCount;
    this.runtimeContext.elapsed_time = Number(elapsedSeconds.toFixed(3));
    this.syncRuntimeBuiltins();
    const frameStartCmd = this.graphicsCommands.length;
    for (const handler of this.eventHandlers.frame) {
      await this.executeBlock(handler.body, this.globalScope);
    }
    return {
      newCommands: this.graphicsCommands.slice(frameStartCmd),
      canvasState: { ...this.canvasState },
      output: [...this.output]
    };
  }

  async dispatchEvent(eventType, payload = {}) {
    if (this.cancelled) return null;
    this.steps = 0;
    if (typeof payload.x === 'number') {
      this.runtimeContext.mouse_x = payload.x;
      this.runtimeContext.pointer_x = payload.x;
    }
    if (typeof payload.y === 'number') {
      this.runtimeContext.mouse_y = payload.y;
      this.runtimeContext.pointer_y = payload.y;
    }
    if (typeof payload.key === 'string') {
      this.runtimeContext.last_key = payload.key;
    }
    if (Array.isArray(payload.keysPressed)) {
      this.runtimeContext.keys_pressed = [...payload.keysPressed];
    }
    this.syncRuntimeBuiltins();

    const handlers = this.eventHandlers[eventType] || [];
    const cmdStart = this.graphicsCommands.length;
    for (const h of handlers) {
      if (eventType === 'key' && h.key) {
        if (String(h.key).toLowerCase() !== String(payload.key || '').toLowerCase()) {
          continue;
        }
      }
      await this.executeBlock(h.body, this.globalScope);
    }
    return {
      newCommands: this.graphicsCommands.slice(cmdStart),
      canvasState: { ...this.canvasState },
      output: [...this.output]
    };
  }

  async executeBlock(statements, scope) {
    for (const stmt of statements) {
      await this.executeStatement(stmt, scope);
    }
  }

  async executeStatement(stmt, scope) {
    await this.checkSafe(stmt.line);

    switch (stmt.type) {
      case 'FunctionDeclaration': {
        this.functions.set(stmt.name, stmt);
        this.recordStep(stmt.line, `Defined reusable function "${stmt.name}" with ${stmt.params.length} ${stmt.params.length === 1 ? 'input' : 'inputs'}.`, scope);
        return;
      }

      case 'EventHandlerStatement': {
        this.eventHandlers[stmt.event].push(stmt);
        this.recordStep(stmt.line, `Registered "${stmt.event}" interactive handler.`, scope);
        return;
      }

      case 'PrintStatement': {
        const values = [];
        for (const expr of stmt.expressions) {
          values.push(await this.evaluate(expr, scope));
        }
        const text = values.map(v => formatVelvetValue(v)).join(' ');
        this.emitOutput(text, stmt.line);
        this.recordStep(stmt.line, `Velvet displays "${text}" in the output panel.`, scope);
        return;
      }

      case 'DeclareStatement': {
        const val = cloneVelvetValue(await this.evaluate(stmt.value, scope));
        scope.define(stmt.name, val);
        this.recordStep(stmt.line, `Velvet remembers ${formatVelvetValue(val, 1)} under the name "${stmt.name}".`, scope);
        return;
      }

      case 'LetStatement': {
        const val = cloneVelvetValue(await this.evaluate(stmt.value, scope));
        if (scope.has(stmt.name)) {
          scope.assign(stmt.name, val);
          this.recordStep(stmt.line, `Velvet updates "${stmt.name}" to ${formatVelvetValue(val, 1)}.`, scope);
        } else {
          scope.define(stmt.name, val);
          this.recordStep(stmt.line, `Velvet creates "${stmt.name}" with the value ${formatVelvetValue(val, 1)}.`, scope);
        }
        return;
      }

      case 'AssignStatement': {
        if (!scope.has(stmt.name)) {
          throw Diagnostics.undefinedVariable(stmt.name, stmt.line, stmt.column || 1, this.source, scope.allNames());
        }
        const oldVal = scope.get(stmt.name);
        const val = cloneVelvetValue(await this.evaluate(stmt.value, scope));
        scope.assign(stmt.name, val);
        this.recordStep(stmt.line, `Velvet changes "${stmt.name}" from ${formatVelvetValue(oldVal, 1)} to ${formatVelvetValue(val, 1)}.`, scope);
        return;
      }

      case 'SetListItemStatement': {
        if (!scope.has(stmt.listName)) {
          throw Diagnostics.undefinedVariable(stmt.listName, stmt.line, stmt.column || 1, this.source, scope.allNames());
        }
        const list = scope.get(stmt.listName);
        if (!Array.isArray(list)) {
          throw Diagnostics.typeMismatch(`"${stmt.listName}" is a ${velvetTypeOf(list)}, not a list.`, 'Only lists have numbered items you can replace.', 'Create a list first, like remember ["a", "b"] as items.', stmt.line, stmt.column || 1, this.source);
        }
        const idx = await this.evaluate(stmt.index, scope);
        if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 1 || idx > list.length) {
          throw Diagnostics.listIndexError(idx, list.length, stmt.line, stmt.column || 1, this.source);
        }
        const newVal = cloneVelvetValue(await this.evaluate(stmt.value, scope));
        list[idx - 1] = newVal;
        this.recordStep(stmt.line, `Velvet replaces item ${idx} of "${stmt.listName}" with ${formatVelvetValue(newVal, 1)}.`, scope);
        return;
      }

      case 'AddToStatement':
      case 'AppendStatement': {
        if (!scope.has(stmt.target)) {
          throw Diagnostics.undefinedVariable(stmt.target, stmt.line, stmt.column || 1, this.source, scope.allNames());
        }
        const current = scope.get(stmt.target);
        const val = cloneVelvetValue(await this.evaluate(stmt.value, scope));

        if (Array.isArray(current)) {
          if (current.length >= this.limits.maxListSize) {
            throw Diagnostics.safetyLimit('memory', this.limits.maxListSize, stmt.line, this.source);
          }
          current.push(val);
          this.recordStep(stmt.line, `Velvet adds ${formatVelvetValue(val, 1)} to the end of list "${stmt.target}".`, scope);
          return;
        }
        if (stmt.type === 'AddToStatement' && typeof current === 'number' && typeof val === 'number') {
          const next = current + val;
          scope.assign(stmt.target, next);
          this.recordStep(stmt.line, `Velvet retrieves "${stmt.target}" (${current}), adds ${val}, and stores ${next} under "${stmt.target}".`, scope);
          return;
        }
        throw Diagnostics.typeMismatch(
          `Cannot add ${velvetTypeOf(val)} to "${stmt.target}" (which holds a ${velvetTypeOf(current)}).`,
          '"add ... to ..." works when adding a number to a number, or adding any item to a list.',
          'Check that both values are numbers, or that the target is a list.',
          stmt.line,
          stmt.column || 1,
          this.source
        );
      }

      case 'CompoundUpdateStatement': {
        if (!scope.has(stmt.target)) {
          throw Diagnostics.undefinedVariable(stmt.target, stmt.line, stmt.column || 1, this.source, scope.allNames());
        }
        const current = scope.get(stmt.target);
        const delta = await this.evaluate(stmt.value, scope);
        if (typeof current !== 'number' || typeof delta !== 'number') {
          throw Diagnostics.typeMismatch(
            `Cannot ${stmt.op} "${stmt.target}" (${velvetTypeOf(current)}) by ${velvetTypeOf(delta)}.`,
            'Arithmetic updates require numbers on both sides.',
            'Make sure both the variable and the amount are numbers.',
            stmt.line,
            stmt.column || 1,
            this.source
          );
        }
        let next;
        if (stmt.op === 'add') next = current + delta;
        else if (stmt.op === 'subtract') next = current - delta;
        else if (stmt.op === 'multiply') next = current * delta;
        else if (stmt.op === 'divide') {
          if (delta === 0) throw Diagnostics.divisionByZero(stmt.line, stmt.column || 1, this.source);
          next = current / delta;
        }
        scope.assign(stmt.target, next);
        this.recordStep(stmt.line, `Velvet updates "${stmt.target}" from ${current} to ${formatVelvetValue(next)}.`, scope);
        return;
      }

      case 'RemoveListStatement': {
        if (!scope.has(stmt.listName)) {
          throw Diagnostics.undefinedVariable(stmt.listName, stmt.line, stmt.column || 1, this.source, scope.allNames());
        }
        const list = scope.get(stmt.listName);
        if (!Array.isArray(list)) {
          throw Diagnostics.typeMismatch(`"${stmt.listName}" is not a list.`, 'Items can only be removed from a list.', 'Check the variable name.', stmt.line, stmt.column || 1, this.source);
        }
        const val = await this.evaluate(stmt.expr, scope);
        if (stmt.mode === 'index') {
          if (typeof val !== 'number' || !Number.isInteger(val) || val < 1 || val > list.length) {
            throw Diagnostics.listIndexError(val, list.length, stmt.line, stmt.column || 1, this.source);
          }
          const removed = list.splice(val - 1, 1)[0];
          this.recordStep(stmt.line, `Velvet removes item ${val} (${formatVelvetValue(removed, 1)}) from "${stmt.listName}".`, scope);
        } else {
          const idx = list.findIndex(item => velvetEquals(item, val));
          if (idx !== -1) {
            list.splice(idx, 1);
            this.recordStep(stmt.line, `Velvet removes ${formatVelvetValue(val, 1)} from "${stmt.listName}".`, scope);
          } else {
            this.recordStep(stmt.line, `${formatVelvetValue(val, 1)} was not in "${stmt.listName}", so the list stayed unchanged.`, scope);
          }
        }
        return;
      }

      case 'AskStatement': {
        const promptText = formatVelvetValue(await this.evaluate(stmt.prompt, scope));
        let answer;
        if (this.recordedInputs && this.inputLog.length < this.recordedInputs.length) {
          answer = this.recordedInputs[this.inputLog.length];
        } else if (this.onInput) {
          answer = await this.onInput(promptText);
        } else {
          answer = '';
        }
        if (this.cancelled) throw new CancelledError();
        const finalAnswer = answer === null || answer === undefined ? '' : String(answer);
        this.inputLog.push(finalAnswer);
        scope.define(stmt.target, finalAnswer);
        this.recordStep(stmt.line, `Velvet asks "${promptText}" and stores the reply "${finalAnswer}" in "${stmt.target}".`, scope);
        return;
      }

      case 'IfStatement': {
        for (let i = 0; i < stmt.branches.length; i++) {
          const b = stmt.branches[i];
          const condVal = await this.evaluate(b.condition, scope);
          const taken = isTruthy(condVal);
          this.recordStep(
            b.line,
            `Velvet checks the condition and finds it is ${taken ? 'true — entering this branch' : 'false — skipping this branch'}.`,
            scope
          );
          if (taken) {
            await this.executeBlock(b.body, scope);
            return;
          }
        }
        if (stmt.elseBody) {
          this.recordStep(stmt.line, 'None of the earlier conditions were true, so Velvet runs the "otherwise" branch.', scope);
          await this.executeBlock(stmt.elseBody, scope);
        }
        return;
      }

      case 'RepeatTimesStatement': {
        const countRaw = await this.evaluate(stmt.count, scope);
        if (typeof countRaw !== 'number' || countRaw < 0 || !Number.isFinite(countRaw)) {
          throw Diagnostics.typeMismatch(
            `"repeat" needs a non-negative number of times, but received ${formatVelvetValue(countRaw, 1)}.`,
            'The repetition count must be 0 or a positive number.',
            'Use a whole number like "repeat 5 times".',
            stmt.line,
            stmt.column || 1,
            this.source
          );
        }
        const total = Math.floor(countRaw);
        for (let i = 0; i < total; i++) {
          await this.checkSafe(stmt.line);
          this.recordStep(stmt.line, `Starting repetition ${i + 1} of ${total}.`, scope);
          try {
            await this.executeBlock(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }

      case 'WhileStatement': {
        while (true) {
          await this.checkSafe(stmt.line);
          const cond = isTruthy(await this.evaluate(stmt.condition, scope));
          this.recordStep(stmt.line, `Checking loop condition: ${cond ? 'true (continuing loop)' : 'false (leaving loop)'}.`, scope);
          if (!cond) break;
          try {
            await this.executeBlock(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }

      case 'ForEachStatement': {
        const listVal = await this.evaluate(stmt.iterable, scope);
        if (!Array.isArray(listVal)) {
          throw Diagnostics.typeMismatch(
            `"for each" needs a list to loop over, but received ${velvetTypeOf(listVal)}.`,
            'You can only iterate item-by-item over a list.',
            'Use a list like ["apple", "banana"] or range_list(1, 5).',
            stmt.line,
            stmt.column || 1,
            this.source
          );
        }
        const snapshot = [...listVal];
        for (let i = 0; i < snapshot.length; i++) {
          await this.checkSafe(stmt.line);
          scope.define(stmt.variable, cloneVelvetValue(snapshot[i]));
          this.recordStep(stmt.line, `Setting "${stmt.variable}" to item ${i + 1} (${formatVelvetValue(snapshot[i], 1)}).`, scope);
          try {
            await this.executeBlock(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }

      case 'CountRangeStatement': {
        const start = await this.evaluate(stmt.start, scope);
        const end = await this.evaluate(stmt.end, scope);
        const step = stmt.step ? await this.evaluate(stmt.step, scope) : (start <= end ? 1 : -1);
        if (typeof start !== 'number' || typeof end !== 'number' || typeof step !== 'number' || step === 0) {
          throw Diagnostics.typeMismatch('Range start, end, and step must be valid non-zero-step numbers.', 'Counting loops step numerically from start to end.', 'Example: count from 1 to 5 as i', stmt.line, stmt.column || 1, this.source);
        }
        for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
          await this.checkSafe(stmt.line);
          scope.define(stmt.variable, i);
          this.recordStep(stmt.line, `Counting: "${stmt.variable}" is now ${i}.`, scope);
          try {
            await this.executeBlock(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }

      case 'BreakStatement':
        this.recordStep(stmt.line, 'Breaking out of the current loop.', scope);
        throw new BreakSignal();

      case 'ContinueStatement':
        this.recordStep(stmt.line, 'Skipping to the next iteration of the loop.', scope);
        throw new ContinueSignal();

      case 'ReturnStatement': {
        const val = stmt.value ? await this.evaluate(stmt.value, scope) : null;
        this.recordStep(stmt.line, `Returning ${formatVelvetValue(val, 1)} from function.`, scope);
        throw new ReturnSignal(val);
      }

      case 'ExpressionStatement':
        await this.evaluate(stmt.expression, scope);
        return;

      case 'WaitStatement': {
        const sec = await this.evaluate(stmt.seconds, scope);
        if (typeof sec !== 'number' || sec < 0 || sec > 30) {
          throw Diagnostics.typeMismatch('Wait duration must be a number between 0 and 30 seconds.', 'Bounded wait keeps programs responsive.', 'Try: wait 0.5 seconds', stmt.line, stmt.column || 1, this.source);
        }
        this.recordStep(stmt.line, `Waiting ${sec} seconds.`, scope);
        await interruptibleWait(sec * 1000, () => this.cancelled);
        if (this.cancelled) throw new CancelledError();
        return;
      }

      case 'GraphicsStatement':
        await this.executeGraphics(stmt, scope);
        return;

      default:
        throw Diagnostics.ambiguousOrUnsupported(stmt.line, 1, this.source, `Unsupported statement "${stmt.type}".`, 'Check the language documentation.');
    }
  }

  async executeGraphics(stmt, scope) {
    const evalArgs = [];
    for (const arg of stmt.args) {
      evalArgs.push(await this.evaluate(arg, scope));
    }

    const assertNum = (v, label) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw Diagnostics.graphicsError(`${label} must be a number, got ${formatVelvetValue(v, 1)}.`, 'Use numeric coordinates and dimensions.', stmt.line, this.source);
      }
    };

    const cmd = { type: stmt.command, args: evalArgs, line: stmt.line };
    switch (stmt.command) {
      case 'canvasSize':
        assertNum(evalArgs[0], 'Canvas width');
        assertNum(evalArgs[1], 'Canvas height');
        this.canvasState.width = Math.max(100, Math.min(2000, Math.round(evalArgs[0])));
        this.canvasState.height = Math.max(100, Math.min(2000, Math.round(evalArgs[1])));
        this.syncRuntimeBuiltins();
        break;
      case 'background':
        this.canvasState.background = String(evalArgs[0]);
        break;
      case 'fill':
        this.canvasState.fill = String(evalArgs[0]);
        this.canvasState.useFill = String(evalArgs[0]).toLowerCase() !== 'none' && String(evalArgs[0]).toLowerCase() !== 'transparent';
        break;
      case 'noFill':
        this.canvasState.useFill = false;
        break;
      case 'stroke':
        this.canvasState.stroke = String(evalArgs[0]);
        this.canvasState.useStroke = String(evalArgs[0]).toLowerCase() !== 'none' && String(evalArgs[0]).toLowerCase() !== 'transparent';
        break;
      case 'noStroke':
        this.canvasState.useStroke = false;
        break;
      case 'strokeWidth':
        assertNum(evalArgs[0], 'Stroke width');
        this.canvasState.strokeWidth = Math.max(0, evalArgs[0]);
        break;
      case 'circle':
        assertNum(evalArgs[0], 'Circle x');
        assertNum(evalArgs[1], 'Circle y');
        assertNum(evalArgs[2], 'Circle radius');
        if (evalArgs[2] < 0) throw Diagnostics.graphicsError('Circle radius cannot be negative.', 'Use a positive radius.', stmt.line, this.source);
        break;
      case 'rect':
        assertNum(evalArgs[0], 'Rectangle x');
        assertNum(evalArgs[1], 'Rectangle y');
        assertNum(evalArgs[2], 'Rectangle width');
        assertNum(evalArgs[3], 'Rectangle height');
        break;
      case 'line':
        assertNum(evalArgs[0], 'Line start x');
        assertNum(evalArgs[1], 'Line start y');
        assertNum(evalArgs[2], 'Line end x');
        assertNum(evalArgs[3], 'Line end y');
        break;
      case 'polygon':
        if (!Array.isArray(evalArgs[0]) || evalArgs[0].length < 3) {
          throw Diagnostics.graphicsError('Polygon requires a list of at least 3 [x, y] points.', 'Example: draw a polygon with [[100, 40], [160, 140], [40, 140]]', stmt.line, this.source);
        }
        break;
      case 'text':
        assertNum(evalArgs[1], 'Text x');
        assertNum(evalArgs[2], 'Text y');
        if (evalArgs[3] !== undefined) assertNum(evalArgs[3], 'Text size');
        break;
      case 'translate':
        assertNum(evalArgs[0], 'Move dx');
        assertNum(evalArgs[1], 'Move dy');
        break;
      case 'rotate':
        assertNum(evalArgs[0], 'Rotation angle');
        break;
      case 'scale':
        assertNum(evalArgs[0], 'Scale x');
        assertNum(evalArgs[1], 'Scale y');
        break;
      default:
        break;
    }

    if (this.graphicsCommands.length >= this.limits.maxGraphicsCommands) {
      // Keep canvas bounded in long animations by clearing older commands if background/clear occurs, else guard
      if (stmt.command === 'clear' || stmt.command === 'background') {
        this.graphicsCommands = [];
      } else {
        this.graphicsCommands.shift();
      }
    }
    this.graphicsCommands.push(cmd);
    this.onGraphics(cmd, { ...this.canvasState });
    this.recordStep(stmt.line, `Graphics: ${stmt.command} (${evalArgs.map(v => formatVelvetValue(v, 1)).join(', ')}).`, scope);
  }

  async evaluate(expr, scope) {
    await this.checkSafe(expr.line || 1);

    switch (expr.type) {
      case 'Literal':
        return cloneVelvetValue(expr.value);

      case 'ColorLiteralOrVar':
        if (scope.has(expr.name)) {
          return scope.get(expr.name);
        }
        if (NAMED_COLORS.has(expr.colorValue)) {
          return expr.colorValue;
        }
        throw Diagnostics.undefinedVariable(expr.name, expr.line, expr.column || 1, this.source, scope.allNames());

      case 'Identifier':
        if (!scope.has(expr.name)) {
          throw Diagnostics.undefinedVariable(expr.name, expr.line, expr.column || 1, this.source, scope.allNames());
        }
        return scope.get(expr.name);

      case 'ListLiteral': {
        if (expr.elements.length > this.limits.maxListSize) {
          throw Diagnostics.safetyLimit('memory', this.limits.maxListSize, expr.line, this.source);
        }
        const arr = [];
        for (const el of expr.elements) {
          arr.push(await this.evaluate(el, scope));
        }
        return arr;
      }

      case 'UnaryExpression': {
        const val = await this.evaluate(expr.operand, scope);
        if (expr.operator === 'not') return !isTruthy(val);
        if (typeof val !== 'number') {
          throw Diagnostics.typeMismatch(`Cannot apply "${expr.operator}" to a ${velvetTypeOf(val)}.`, 'Numeric signs only apply to numbers.', 'Check that the value is a number.', expr.line, 1, this.source);
        }
        return expr.operator === '-' ? -val : +val;
      }

      case 'LogicalExpression': {
        const left = await this.evaluate(expr.left, scope);
        if (expr.operator === 'and') {
          return isTruthy(left) ? isTruthy(await this.evaluate(expr.right, scope)) : false;
        }
        if (expr.operator === 'or') {
          return isTruthy(left) ? true : isTruthy(await this.evaluate(expr.right, scope));
        }
        return false;
      }

      case 'BinaryExpression':
        return this.evalBinary(expr, scope);

      case 'IndexExpression': {
        const target = await this.evaluate(expr.target, scope);
        const index = await this.evaluate(expr.index, scope);
        if (Array.isArray(target)) {
          if (typeof index !== 'number' || !Number.isInteger(index) || index < 1 || index > target.length) {
            throw Diagnostics.listIndexError(index, target.length, expr.line, expr.column || 1, this.source);
          }
          return cloneVelvetValue(target[index - 1]);
        }
        if (typeof target === 'string') {
          if (typeof index !== 'number' || !Number.isInteger(index) || index < 1 || index > target.length) {
            throw Diagnostics.listIndexError(index, target.length, expr.line, expr.column || 1, this.source);
          }
          return target[index - 1];
        }
        throw Diagnostics.typeMismatch(`Cannot read position ${index} of a ${velvetTypeOf(target)}.`, 'Only lists and text support numbered positions.', 'Use a list or text value.', expr.line, expr.column || 1, this.source);
      }

      case 'CallExpression':
        return this.evalCall(expr, scope);

      default:
        throw Diagnostics.ambiguousOrUnsupported(expr.line || 1, 1, this.source, `Unknown expression "${expr.type}".`, 'Check your expression syntax.');
    }
  }

  async evalBinary(expr, scope) {
    const left = await this.evaluate(expr.left, scope);
    const right = await this.evaluate(expr.right, scope);
    const op = expr.operator;

    if (op === '+') {
      if (typeof left === 'number' && typeof right === 'number') return left + right;
      if (typeof left === 'string' || typeof right === 'string') {
        if (Array.isArray(left) || Array.isArray(right)) {
          return formatVelvetValue(left) + formatVelvetValue(right);
        }
        return formatVelvetValue(left) + formatVelvetValue(right);
      }
      if (Array.isArray(left) && Array.isArray(right)) {
        if (left.length + right.length > this.limits.maxListSize) {
          throw Diagnostics.safetyLimit('memory', this.limits.maxListSize, expr.line, this.source);
        }
        return [...cloneVelvetValue(left), ...cloneVelvetValue(right)];
      }
      throw Diagnostics.typeMismatch(
        `Cannot add ${velvetTypeOf(left)} (${formatVelvetValue(left, 1)}) and ${velvetTypeOf(right)} (${formatVelvetValue(right, 1)}).`,
        'Numbers can be added to numbers, and text can be joined with "+".',
        'Convert numbers or values with to_text(...) if you want to join them as text.',
        expr.line,
        1,
        this.source
      );
    }

    if (['-', '*', '/', '%', '^'].includes(op)) {
      if (typeof left !== 'number' || typeof right !== 'number') {
        throw Diagnostics.typeMismatch(
          `Cannot calculate ${velvetTypeOf(left)} ${op} ${velvetTypeOf(right)}.`,
          'Arithmetic operators (-, *, /, %, ^) only work on numbers.',
          'Use numbers, or convert numeric text with to_number(...).',
          expr.line,
          1,
          this.source
        );
      }
      if ((op === '/' || op === '%') && right === 0) {
        throw Diagnostics.divisionByZero(expr.line, 1, this.source);
      }
      if (op === '-') return left - right;
      if (op === '*') return left * right;
      if (op === '/') return left / right;
      if (op === '%') return left % right;
      if (op === '^') return Math.pow(left, right);
    }

    if (op === '==') return velvetEquals(left, right);
    if (op === '!=') return !velvetEquals(left, right);

    if (['<', '<=', '>', '>='].includes(op)) {
      if (typeof left === 'number' && typeof right === 'number') {
        if (op === '<') return left < right;
        if (op === '<=') return left <= right;
        if (op === '>') return left > right;
        if (op === '>=') return left >= right;
      }
      if (typeof left === 'string' && typeof right === 'string') {
        if (op === '<') return left < right;
        if (op === '<=') return left <= right;
        if (op === '>') return left > right;
        if (op === '>=') return left >= right;
      }
      throw Diagnostics.typeMismatch(
        `Cannot compare ${velvetTypeOf(left)} and ${velvetTypeOf(right)} with "${op}".`,
        'Comparisons require both sides to be numbers (or both sides to be text).',
        'Make sure both values have the same type before comparing.',
        expr.line,
        1,
        this.source
      );
    }

    if (op === 'contains') {
      if (Array.isArray(left)) return left.some(item => velvetEquals(item, right));
      if (typeof left === 'string') return left.includes(formatVelvetValue(right));
      throw Diagnostics.typeMismatch(`Cannot check if ${velvetTypeOf(left)} contains something.`, '"contains" works on lists and text.', 'Use a list or text on the left side.', expr.line, 1, this.source);
    }

    if (op === 'in') {
      if (Array.isArray(right)) return right.some(item => velvetEquals(item, left));
      if (typeof right === 'string') return right.includes(formatVelvetValue(left));
      throw Diagnostics.typeMismatch(`Cannot check if a value is in ${velvetTypeOf(right)}.`, '"is in" expects a list or text on the right side.', 'Use a list or text on the right side.', expr.line, 1, this.source);
    }

    return false;
  }

  async evalCall(expr, scope) {
    const args = [];
    for (const a of expr.args) {
      args.push(await this.evaluate(a, scope));
    }

    // 1. User-defined function
    if (this.functions.has(expr.callee)) {
      const fnDef = this.functions.get(expr.callee);
      if (args.length !== fnDef.params.length) {
        throw Diagnostics.argumentMismatch(expr.callee, fnDef.params.length, fnDef.params.length, args.length, expr.line, expr.column || 1, this.source);
      }
      this.recursionDepth++;
      if (this.recursionDepth > this.limits.maxRecursion) {
        this.recursionDepth--;
        throw Diagnostics.safetyLimit('recursion', this.limits.maxRecursion, expr.line, this.source);
      }

      const fnScope = new Scope(`${expr.callee}(${args.map(a => formatVelvetValue(a, 1)).join(', ')})`, this.globalScope);
      fnDef.params.forEach((p, idx) => {
        fnScope.define(p, cloneVelvetValue(args[idx]));
      });
      this.recordStep(expr.line, `Calling function "${expr.callee}" with ${args.length === 0 ? 'no inputs' : args.map(a => formatVelvetValue(a, 1)).join(', ')}.`, fnScope);

      let result = null;
      try {
        await this.executeBlock(fnDef.body, fnScope);
      } catch (sig) {
        if (sig instanceof ReturnSignal) {
          result = sig.value;
        } else {
          this.recursionDepth--;
          throw sig;
        }
      }
      this.recursionDepth--;
      this.recordStep(expr.line, `Function "${expr.callee}" finished and returned ${formatVelvetValue(result, 1)}.`, scope);
      return result;
    }

    // 2. Built-in stdlib function
    if (Object.prototype.hasOwnProperty.call(this.stdlib, expr.callee)) {
      const entry = this.stdlib[expr.callee];
      if (args.length < entry.min || args.length > entry.max) {
        throw Diagnostics.argumentMismatch(expr.callee, entry.min, entry.max, args.length, expr.line, expr.column || 1, this.source);
      }
      return entry.fn(args, expr.line, this.source);
    }

    const knownFns = [...this.functions.keys(), ...Object.keys(this.stdlib)];
    throw Diagnostics.undefinedFunction(expr.callee, expr.line, expr.column || 1, this.source, knownFns);
  }

  emitOutput(text, line) {
    if (this.output.length >= this.limits.maxOutputLines) {
      throw Diagnostics.safetyLimit('output', this.limits.maxOutputLines, line, this.source);
    }
    this.output.push(text);
    this.onOutput(text);
  }

  serializeScope(scope) {
    const chain = [];
    let cur = scope;
    while (cur) {
      const entries = [];
      for (const [k, v] of cur.vars.entries()) {
        // Hide creative runtime context keys from Global unless user explicitly modified or creative program
        if (cur === this.globalScope && k in this.runtimeContext && !this.hasEventHandlers() && this.graphicsCommands.length === 0) {
          continue;
        }
        entries.push({
          name: k,
          type: velvetTypeOf(v),
          value: cloneVelvetValue(v),
          formatted: formatVelvetValue(v, 1)
        });
      }
      chain.unshift({ scopeName: cur.name, entries });
      cur = cur.parent;
    }
    return chain;
  }

  recordStep(line, thought, scope) {
    if (!this.recordTrace) return;
    if (this.trace.length >= this.limits.maxTraceSteps) {
      this.traceTruncated = true;
      return;
    }

    const rawScopes = this.serializeScope(scope);
    const nextSnapshot = new Map();
    const annotatedScopes = rawScopes.map(sc => ({
      scopeName: sc.scopeName,
      entries: sc.entries.map(entry => {
        const key = `${sc.scopeName}::${entry.name}`;
        nextSnapshot.set(key, entry.formatted);
        let status = 'unchanged';
        let previousValue = null;
        if (!this.prevScopeSnapshot.has(key)) {
          status = 'new';
        } else {
          previousValue = this.prevScopeSnapshot.get(key);
          if (previousValue !== entry.formatted) {
            status = 'changed';
          }
        }
        return {
          ...entry,
          previousValue,
          status
        };
      })
    }));
    this.prevScopeSnapshot = nextSnapshot;

    this.trace.push({
      step: this.trace.length + 1,
      line,
      thought,
      scopes: annotatedScopes,
      output: [...this.output],
      graphicsCommands: this.graphicsCommands.slice(),
      canvasState: { ...this.canvasState }
    });
  }
}

export async function runVelvet(source, options = {}) {
  const runtime = new VelvetRuntime(source, options);
  return runtime.run();
}

function interruptibleWait(ms, isCancelled) {
  return new Promise(resolve => {
    if (ms <= 0) return resolve();
    const start = Date.now();
    const timer = setInterval(() => {
      if (isCancelled() || Date.now() - start >= ms) {
        clearInterval(timer);
        resolve();
      }
    }, Math.min(25, ms));
  });
}
