import { Diagnostics } from './errors.js';

export function velvetTypeOf(val) {
  if (val === null || val === undefined) return 'nothing';
  if (typeof val === 'number') return 'number';
  if (typeof val === 'string') return 'text';
  if (typeof val === 'boolean') return 'boolean';
  if (Array.isArray(val)) return 'list';
  return 'value';
}

export function formatVelvetValue(val, depth = 0) {
  if (val === null || val === undefined) return 'nothing';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') {
    if (Object.is(val, -0)) return '0';
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(10)));
  }
  if (typeof val === 'string') {
    return depth > 0 ? `"${val}"` : val;
  }
  if (Array.isArray(val)) {
    if (depth > 3) return '[...]';
    return `[${val.map(v => formatVelvetValue(v, depth + 1)).join(', ')}]`;
  }
  return String(val);
}

export function cloneVelvetValue(val) {
  if (Array.isArray(val)) {
    return val.map(v => cloneVelvetValue(v));
  }
  return val;
}

export function isTruthy(val) {
  if (val === null || val === undefined || val === false) return false;
  if (val === 0 || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

export function velvetEquals(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, i) => velvetEquals(item, b[i]));
  }
  return false;
}

function assertNumber(val, fnName, line, source) {
  if (typeof val !== 'number' || Number.isNaN(val)) {
    throw Diagnostics.typeMismatch(
      `"${fnName}" expected a number, but received ${velvetTypeOf(val)} (${formatVelvetValue(val, 1)}).`,
      'Mathematical functions only work on numeric values.',
      `Pass a number to ${fnName}(...), or convert text with to_number(...).`,
      line,
      1,
      source
    );
  }
}

function assertList(val, fnName, line, source) {
  if (!Array.isArray(val)) {
    throw Diagnostics.typeMismatch(
      `"${fnName}" expected a list, but received ${velvetTypeOf(val)}.`,
      'This operation works on lists like ["a", "b", "c"].',
      `Pass a list variable to ${fnName}(...).`,
      line,
      1,
      source
    );
  }
}

export function createStdlib({ getRandom = () => Math.random(), getNow = () => new Date(), maxListSize = 10000 } = {}) {
  return {
    // Math
    abs: { min: 1, max: 1, fn: ([x], l, s) => { assertNumber(x, 'abs', l, s); return Math.abs(x); } },
    round: { min: 1, max: 1, fn: ([x], l, s) => { assertNumber(x, 'round', l, s); return Math.round(x); } },
    floor: { min: 1, max: 1, fn: ([x], l, s) => { assertNumber(x, 'floor', l, s); return Math.floor(x); } },
    ceil: { min: 1, max: 1, fn: ([x], l, s) => { assertNumber(x, 'ceil', l, s); return Math.ceil(x); } },
    sqrt: {
      min: 1,
      max: 1,
      fn: ([x], l, s) => {
        assertNumber(x, 'sqrt', l, s);
        if (x < 0) {
          throw Diagnostics.typeMismatch('Cannot take the square root of a negative number.', `sqrt received ${x}.`, 'Pass 0 or a positive number to sqrt(...).', l, 1, s);
        }
        return Math.sqrt(x);
      }
    },
    pow: {
      min: 2,
      max: 2,
      fn: ([a, b], l, s) => {
        assertNumber(a, 'pow', l, s);
        assertNumber(b, 'pow', l, s);
        return Math.pow(a, b);
      }
    },
    min: {
      min: 1,
      max: 64,
      fn: (args, l, s) => {
        const flat = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
        if (flat.length === 0) throw Diagnostics.typeMismatch('min cannot find the smallest item of an empty list.', 'There are no numbers to compare.', 'Add at least one number.', l, 1, s);
        flat.forEach(v => assertNumber(v, 'min', l, s));
        return Math.min(...flat);
      }
    },
    max: {
      min: 1,
      max: 64,
      fn: (args, l, s) => {
        const flat = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
        if (flat.length === 0) throw Diagnostics.typeMismatch('max cannot find the largest item of an empty list.', 'There are no numbers to compare.', 'Add at least one number.', l, 1, s);
        flat.forEach(v => assertNumber(v, 'max', l, s));
        return Math.max(...flat);
      }
    },
    clamp: {
      min: 3,
      max: 3,
      fn: ([x, low, high], l, s) => {
        assertNumber(x, 'clamp', l, s);
        assertNumber(low, 'clamp', l, s);
        assertNumber(high, 'clamp', l, s);
        return Math.min(Math.max(x, low), high);
      }
    },
    sin: { min: 1, max: 1, fn: ([deg], l, s) => { assertNumber(deg, 'sin', l, s); return Math.sin((deg * Math.PI) / 180); } },
    cos: { min: 1, max: 1, fn: ([deg], l, s) => { assertNumber(deg, 'cos', l, s); return Math.cos((deg * Math.PI) / 180); } },
    tan: { min: 1, max: 1, fn: ([deg], l, s) => { assertNumber(deg, 'tan', l, s); return Math.tan((deg * Math.PI) / 180); } },
    atan2: { min: 2, max: 2, fn: ([y, x], l, s) => { assertNumber(y, 'atan2', l, s); assertNumber(x, 'atan2', l, s); return (Math.atan2(y, x) * 180) / Math.PI; } },
    pi: { min: 0, max: 0, fn: () => Math.PI },

    // Random
    random_number: {
      min: 2,
      max: 2,
      fn: ([min, max], l, s) => {
        assertNumber(min, 'random_number', l, s);
        assertNumber(max, 'random_number', l, s);
        const lo = Math.ceil(Math.min(min, max));
        const hi = Math.floor(Math.max(min, max));
        return Math.floor(getRandom() * (hi - lo + 1)) + lo;
      }
    },
    random_decimal: { min: 0, max: 0, fn: () => Number(getRandom().toFixed(4)) },
    random_choice: {
      min: 1,
      max: 1,
      fn: ([list], l, s) => {
        assertList(list, 'random_choice', l, s);
        if (list.length === 0) {
          throw Diagnostics.listIndexError(1, 0, l, 1, s);
        }
        const idx = Math.floor(getRandom() * list.length);
        return cloneVelvetValue(list[idx]);
      }
    },

    // Text & Conversion
    uppercase: { min: 1, max: 1, fn: ([x]) => String(formatVelvetValue(x)).toUpperCase() },
    lowercase: { min: 1, max: 1, fn: ([x]) => String(formatVelvetValue(x)).toLowerCase() },
    trim: { min: 1, max: 1, fn: ([x]) => String(formatVelvetValue(x)).trim() },
    length: {
      min: 1,
      max: 1,
      fn: ([x], l, s) => {
        if (typeof x === 'string' || Array.isArray(x)) return x.length;
        throw Diagnostics.typeMismatch(`Cannot measure the length of a ${velvetTypeOf(x)}.`, '"length" works on text and lists.', 'Pass text (like "hello") or a list (like [1, 2, 3]).', l, 1, s);
      }
    },
    contains: {
      min: 2,
      max: 2,
      fn: ([haystack, needle], l, s) => {
        if (Array.isArray(haystack)) return haystack.some(el => velvetEquals(el, needle));
        if (typeof haystack === 'string') return haystack.includes(formatVelvetValue(needle));
        throw Diagnostics.typeMismatch(`Cannot check "contains" on a ${velvetTypeOf(haystack)}.`, '"contains" works on lists and text.', 'Pass a list or text as the first argument.', l, 1, s);
      }
    },
    replace_text: {
      min: 3,
      max: 3,
      fn: ([text, oldStr, newStr]) => formatVelvetValue(text).split(formatVelvetValue(oldStr)).join(formatVelvetValue(newStr))
    },
    split: {
      min: 2,
      max: 2,
      fn: ([text, sep]) => formatVelvetValue(text).split(formatVelvetValue(sep))
    },
    join: {
      min: 2,
      max: 2,
      fn: ([list, sep], l, s) => {
        assertList(list, 'join', l, s);
        return list.map(v => formatVelvetValue(v)).join(formatVelvetValue(sep));
      }
    },
    starts_with: { min: 2, max: 2, fn: ([text, prefix]) => formatVelvetValue(text).startsWith(formatVelvetValue(prefix)) },
    ends_with: { min: 2, max: 2, fn: ([text, suffix]) => formatVelvetValue(text).endsWith(formatVelvetValue(suffix)) },
    to_text: { min: 1, max: 1, fn: ([x]) => formatVelvetValue(x) },
    to_number: {
      min: 1,
      max: 1,
      fn: ([x], l, s) => {
        if (typeof x === 'number') return x;
        if (typeof x === 'boolean') return x ? 1 : 0;
        if (typeof x === 'string') {
          const trimmed = x.trim();
          if (trimmed === '' || Number.isNaN(Number(trimmed))) {
            throw Diagnostics.typeMismatch(`Could not turn "${x}" into a number.`, 'The text contains characters that are not a valid number.', 'Provide numeric text like "42" or "3.14".', l, 1, s);
          }
          return Number(trimmed);
        }
        throw Diagnostics.typeMismatch(`Cannot convert ${velvetTypeOf(x)} to a number.`, 'Only numbers, booleans, and numeric text can become numbers.', 'Pass numeric text like "12".', l, 1, s);
      }
    },

    // Lists
    sorted: {
      min: 1,
      max: 1,
      fn: ([list], l, s) => {
        assertList(list, 'sorted', l, s);
        const copy = cloneVelvetValue(list);
        copy.sort((a, b) => {
          if (typeof a === 'number' && typeof b === 'number') return a - b;
          return formatVelvetValue(a).localeCompare(formatVelvetValue(b));
        });
        return copy;
      }
    },
    reversed: {
      min: 1,
      max: 1,
      fn: ([list], l, s) => {
        assertList(list, 'reversed', l, s);
        return cloneVelvetValue(list).reverse();
      }
    },
    range_list: {
      min: 2,
      max: 2,
      fn: ([start, end], l, s) => {
        assertNumber(start, 'range_list', l, s);
        assertNumber(end, 'range_list', l, s);
        const step = start <= end ? 1 : -1;
        const count = Math.abs(Math.floor(end) - Math.floor(start)) + 1;
        if (count > maxListSize) {
          throw Diagnostics.safetyLimit('memory', maxListSize, l, s);
        }
        const out = [];
        for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
          out.push(i);
        }
        return out;
      }
    },
    sum_list: {
      min: 1,
      max: 1,
      fn: ([list], l, s) => {
        assertList(list, 'sum_list', l, s);
        let sum = 0;
        for (const item of list) {
          assertNumber(item, 'sum_list', l, s);
          sum += item;
        }
        return sum;
      }
    },
    index_of: {
      min: 2,
      max: 2,
      fn: ([list, target], l, s) => {
        assertList(list, 'index_of', l, s);
        const idx = list.findIndex(item => velvetEquals(item, target));
        return idx === -1 ? 0 : idx + 1; // 1-based indexing; 0 means not found
      }
    },

    // Time
    current_year: { min: 0, max: 0, fn: () => getNow().getFullYear() },
    current_month: { min: 0, max: 0, fn: () => getNow().getMonth() + 1 },
    current_day: { min: 0, max: 0, fn: () => getNow().getDate() },
    current_hour: { min: 0, max: 0, fn: () => getNow().getHours() },
    current_minute: { min: 0, max: 0, fn: () => getNow().getMinutes() },
    current_second: { min: 0, max: 0, fn: () => getNow().getSeconds() },
    timestamp_ms: { min: 0, max: 0, fn: () => getNow().getTime() },

    // Colours
    rgb: {
      min: 3,
      max: 3,
      fn: ([r, g, b], l, s) => {
        assertNumber(r, 'rgb', l, s);
        assertNumber(g, 'rgb', l, s);
        assertNumber(b, 'rgb', l, s);
        return `rgb(${clamp255(r)}, ${clamp255(g)}, ${clamp255(b)})`;
      }
    },
    rgba: {
      min: 4,
      max: 4,
      fn: ([r, g, b, a], l, s) => {
        assertNumber(r, 'rgba', l, s);
        assertNumber(g, 'rgba', l, s);
        assertNumber(b, 'rgba', l, s);
        assertNumber(a, 'rgba', l, s);
        return `rgba(${clamp255(r)}, ${clamp255(g)}, ${clamp255(b)}, ${Math.max(0, Math.min(1, a))})`;
      }
    },
    hsl: {
      min: 3,
      max: 3,
      fn: ([h, sat, light], l, s) => {
        assertNumber(h, 'hsl', l, s);
        assertNumber(sat, 'hsl', l, s);
        assertNumber(light, 'hsl', l, s);
        return `hsl(${Math.round(h)}, ${Math.max(0, Math.min(100, sat))}%, ${Math.max(0, Math.min(100, light))}%)`;
      }
    },

    // Collision Helpers
    circles_collide: {
      min: 6,
      max: 6,
      fn: ([x1, y1, r1, x2, y2, r2], l, s) => {
        [x1, y1, r1, x2, y2, r2].forEach(n => assertNumber(n, 'circles_collide', l, s));
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.hypot(dx, dy) <= r1 + r2;
      }
    },
    rects_collide: {
      min: 8,
      max: 8,
      fn: ([x1, y1, w1, h1, x2, y2, w2, h2], l, s) => {
        [x1, y1, w1, h1, x2, y2, w2, h2].forEach(n => assertNumber(n, 'rects_collide', l, s));
        return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
      }
    }
  };
}

function clamp255(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}
