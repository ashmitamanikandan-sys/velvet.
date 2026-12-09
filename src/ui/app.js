import { formatVelvetCode, CancelledError, VelvetError } from '../core/index.js';
import { VelvetRunner } from '../runtime/worker-client.js';
import { renderGraphicsCommands, exportCanvasAsPNG } from '../runtime/canvas-renderer.js';
import {
  loadSettings,
  saveSettings,
  listProjects,
  saveProject,
  deleteProject,
  loadAcademyProgress,
  saveAcademyProgress,
  exportProjectAsVlt,
  parseImportedVlt,
  encodeShareLink,
  decodeShareLink
} from '../storage/storage.js';
import { OFFICIAL_EXAMPLES, PROJECT_TEMPLATES } from '../data/examples.js';
import { ACADEMY_CHAPTERS } from '../data/academy.js';
import { DOC_SECTIONS } from '../data/docs.js';
import { escapeHTML, highlightVelvetSource, getAutocompleteMatches } from './highlighter.js';
import { renderLensPanel } from './lens-panel.js';
import {
  renderHomeView,
  renderWorkspaceView,
  renderAcademyView,
  renderLibraryView,
  renderDocsView
} from './views.js';

const DEFAULT_STUDIO_CODE = `# Welcome to Velvet Studio
remember "world" as name

repeat 3 times
  say "Hello, " + name
end`;

const DEFAULT_CREATIVE_CODE = `# Velvet Creative Canvas
set canvas size to 560 by 400
make the background "#140F13"
set the fill colour to "#C995AA"
set the stroke colour to "#F2E8DA"
set stroke width to 2

draw a circle at 280, 200 with radius 70
draw text "velvet." at 245, 208 with size 24`;

const runner = new VelvetRunner();

const state = {
  route: 'home',
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  settings: loadSettings(),
  projects: [],
  homeDemo: {
    code: DEFAULT_STUDIO_CODE,
    output: [],
    error: null
  },
  workspace: {
    mode: 'studio',
    project: { id: null, name: 'Untitled Program', category: 'General' },
    code: DEFAULT_STUDIO_CODE,
    undoStack: [DEFAULT_STUDIO_CODE],
    redoStack: [],
    isDirty: false,
    isRunning: false,
    hasEventLoop: false,
    rightTab: 'output',
    showLens: false,
    showFind: false,
    findQuery: '',
    replaceQuery: '',
    fullscreen: false,
    output: [],
    askPrompt: null,
    askResolver: null,
    error: null,
    graphicsCommands: [],
    canvasState: { width: 560, height: 400, background: '#140F13' },
    sharedBanner: false,
    autocompleteItems: [],
    autocompleteIdx: 0
  },
  lens: {
    trace: [],
    traceIndex: 0,
    traceTruncated: false,
    maxTraceSteps: 1500,
    isPlaying: false,
    playSpeed: 1,
    playTimer: null,
    lensTab: 'inspect',
    translateLang: 'python',
    expandedPaths: new Set()
  },
  academy: {
    selectedLessonId: ACADEMY_CHAPTERS[0].lessons[0].id,
    exerciseCode: ACADEMY_CHAPTERS[0].lessons[0].starterCode,
    challengeCode: ACADEMY_CHAPTERS[0].lessons[0].challengeStarter,
    activeTab: 'exercise',
    showHintIdx: 0,
    exerciseFeedback: null,
    challengeFeedback: null,
    progress: {
      completedLessons: [],
      completedExercises: [],
      completedChallenges: [],
      currentChapter: 1,
      xp: 0,
      achievements: []
    }
  },
  library: {
    tab: 'examples',
    search: '',
    category: 'All'
  },
  docs: {
    search: '',
    activeId: DOC_SECTIONS[0].id
  },
  modal: null // { type: 'palette' | 'settings' | 'confirm' | 'prompt' | 'info', ... }
};

let autosaveTimer = null;
const rootEl = document.getElementById('app-root');
const modalEl = document.getElementById('modal-root');
const offlineEl = document.getElementById('offline-indicator');
const fileInputEl = document.getElementById('vlt-file-input');

init();

async function init() {
  applyVisualSettings();
  updateOnlineStatus();
  window.addEventListener('online', () => { state.isOnline = true; updateOnlineStatus(); });
  window.addEventListener('offline', () => { state.isOnline = false; updateOnlineStatus(); });

  state.projects = await listProjects();
  state.academy.progress = await loadAcademyProgress();

  // Check for shareable link in URL hash (never auto-execute!)
  const handleShareHash = () => {
    if (!window.location.hash.startsWith('#share=')) return;
    try {
      const shared = decodeShareLink(window.location.hash);
      if (shared) {
        loadCodeIntoWorkspace({
          mode: shared.code.includes('draw ') || shared.code.includes('background') ? 'creative' : 'studio',
          project: { id: null, name: shared.name, category: shared.category },
          code: shared.code,
          sharedBanner: true
        });
      }
    } catch (err) {
      openInfoModal('Shared Link Issue', err.message || 'Could not decode this shared Velvet link.');
    }
  };
  handleShareHash();
  window.addEventListener('hashchange', handleShareHash);

  registerTopNavigation();
  registerGlobalShortcuts();
  registerFileImport();
  registerServiceWorker();
  render();
}

function applyVisualSettings() {
  document.body.classList.toggle('reduced-motion', Boolean(state.settings.reducedMotion));
}

function updateOnlineStatus() {
  if (!offlineEl) return;
  if (state.isOnline) {
    offlineEl.textContent = 'Ready · Local';
    offlineEl.classList.remove('offline');
  } else {
    offlineEl.textContent = 'Offline Mode';
    offlineEl.classList.add('offline');
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service worker registration optional
    });
  }
}

function registerTopNavigation() {
  document.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });
  document.getElementById('open-palette-btn')?.addEventListener('click', openCommandPalette);
  document.getElementById('open-settings-btn')?.addEventListener('click', openSettingsModal);
}

function registerGlobalShortcuts() {
  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette();
      return;
    }
    if (e.key === 'Escape' && state.modal) {
      e.preventDefault();
      closeModal();
      return;
    }
    if ((state.route === 'studio' || state.route === 'creative') && !state.modal) {
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        runWorkspaceProgram();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrentProject(false);
      }
    }
  });
}

function registerFileImport() {
  fileInputEl?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    fileInputEl.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedVlt(file.name, text);
      const saved = await saveProject({
        name: imported.name,
        category: imported.category,
        code: imported.code
      });
      state.projects = await listProjects();
      loadCodeIntoWorkspace({
        mode: imported.code.includes('draw ') || imported.code.includes('background') ? 'creative' : 'studio',
        project: saved,
        code: saved.code,
        sharedBanner: false
      });
    } catch (err) {
      openInfoModal('Import Failed', err.message || 'Could not import that .vlt file.');
    }
  });
}

function navigate(route) {
  if (route !== 'studio' && route !== 'creative') {
    stopExecution();
  }
  if (route === 'creative' && state.route !== 'creative') {
    state.workspace.mode = 'creative';
    state.workspace.rightTab = 'canvas';
    if (!state.workspace.project.id && state.workspace.code === DEFAULT_STUDIO_CODE && !state.workspace.isDirty) {
      state.workspace.code = DEFAULT_CREATIVE_CODE;
      state.workspace.undoStack = [DEFAULT_CREATIVE_CODE];
    }
  } else if (route === 'studio' && state.route !== 'studio') {
    state.workspace.mode = 'studio';
    if (state.workspace.rightTab !== 'canvas') state.workspace.rightTab = 'output';
  }
  state.route = route;
  updateNavActiveState();
  render();
}

function updateNavActiveState() {
  document.querySelectorAll('.nav-link').forEach(btn => {
    if (btn.dataset.nav === state.route) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
}

function render() {
  updateNavActiveState();

  if (state.route === 'home') {
    rootEl.innerHTML = renderHomeView(state.homeDemo);
    bindHomeEvents();
  } else if (state.route === 'studio' || state.route === 'creative') {
    const currentStepFrame = state.lens.trace[state.lens.traceIndex];
    const debugLine = state.workspace.showLens && currentStepFrame ? currentStepFrame.line : null;
    rootEl.innerHTML = renderWorkspaceView({
      ...state.workspace,
      debugLine,
      fontSize: state.settings.fontSize
    });
    bindWorkspaceEvents();
    if (state.workspace.showLens) {
      renderLensIntoContainer();
    }
    drawWorkspaceCanvas();
  } else if (state.route === 'academy') {
    rootEl.innerHTML = renderAcademyView(state.academy, state.settings);
    bindAcademyEvents();
  } else if (state.route === 'library') {
    rootEl.innerHTML = renderLibraryView({ ...state.library, projects: state.projects });
    bindLibraryEvents();
  } else if (state.route === 'docs') {
    rootEl.innerHTML = renderDocsView(state.docs);
    bindDocsEvents();
  }

  renderModal();
}

/* ---------------- HOME ---------------- */
function bindHomeEvents() {
  const demoEditor = document.getElementById('home-demo-editor');
  demoEditor?.addEventListener('input', () => {
    state.homeDemo.code = demoEditor.value;
  });

  rootEl.querySelector('[data-home-run]')?.addEventListener('click', async () => {
    const out = [];
    state.homeDemo.output = [];
    state.homeDemo.error = null;
    try {
      const res = await runner.run(state.homeDemo.code, {
        onOutput: (line) => out.push(line)
      });
      state.homeDemo.output = res.output;
    } catch (err) {
      state.homeDemo.error = err.plainEnglish || err.message;
    }
    render();
  });

  rootEl.querySelector('[data-home-open-studio]')?.addEventListener('click', () => {
    loadCodeIntoWorkspace({
      mode: 'studio',
      project: { id: null, name: 'Homepage Demo', category: 'First programs' },
      code: state.homeDemo.code
    });
  });

  bindSharedActionButtons();
}

function bindSharedActionButtons() {
  rootEl.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });
  rootEl.querySelectorAll('[data-open-example]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ex = OFFICIAL_EXAMPLES.find(e => e.id === btn.dataset.openExample);
      if (!ex) return;
      const runNow = btn.dataset.runNow === 'true';
      loadCodeIntoWorkspace({
        mode: ex.mode === 'creative' ? 'creative' : 'studio',
        project: { id: null, name: ex.title, category: ex.category },
        code: ex.code
      });
      if (runNow) runWorkspaceProgram();
    });
  });
}

/* ---------------- WORKSPACE (STUDIO & CREATIVE) ---------------- */
function loadCodeIntoWorkspace({ mode = 'studio', project, code, sharedBanner = false, openLens = false }) {
  stopExecution();
  state.workspace.mode = mode;
  state.workspace.project = { ...project };
  state.workspace.code = code;
  state.workspace.undoStack = [code];
  state.workspace.redoStack = [];
  state.workspace.isDirty = false;
  state.workspace.output = [];
  state.workspace.error = null;
  state.workspace.askPrompt = null;
  state.workspace.graphicsCommands = [];
  state.workspace.rightTab = mode === 'creative' || code.includes('draw ') || code.includes('background') ? 'canvas' : 'output';
  state.workspace.sharedBanner = sharedBanner;
  if (openLens) state.workspace.showLens = true;
  state.lens.trace = [];
  state.lens.traceIndex = 0;
  state.route = mode;
  render();
}

function bindWorkspaceEvents() {
  bindSharedActionButtons();

  const editor = document.getElementById('velvet-editor');
  const highlight = document.getElementById('editor-highlight');
  const gutter = document.getElementById('editor-gutter');

  if (editor) {
    const syncScroll = () => {
      if (highlight) {
        highlight.scrollTop = editor.scrollTop;
        highlight.scrollLeft = editor.scrollLeft;
      }
      if (gutter) gutter.scrollTop = editor.scrollTop;
    };

    editor.addEventListener('scroll', syncScroll);

    editor.addEventListener('input', () => {
      updateEditorCode(editor.value, true);
      updateAutocomplete(editor);
      refreshEditorOverlay();
    });

    editor.addEventListener('keydown', (e) => handleEditorKeydown(e, editor));
  }

  rootEl.querySelector('[data-dismiss-shared]')?.addEventListener('click', () => {
    state.workspace.sharedBanner = false;
    render();
  });

  rootEl.querySelectorAll('[data-right-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.workspace.rightTab = btn.dataset.rightTab;
      render();
    });
  });

  rootEl.querySelectorAll('[data-ac-idx]').forEach(btn => {
    btn.addEventListener('click', () => applyAutocomplete(Number(btn.dataset.acIdx)));
  });

  // Toolbar actions
  rootEl.querySelectorAll('[data-ws]').forEach(btn => {
    btn.addEventListener('click', () => handleWorkspaceAction(btn.dataset.ws));
  });

  // Editor actions
  rootEl.querySelectorAll('[data-ed]').forEach(btn => {
    btn.addEventListener('click', () => handleEditorAction(btn.dataset.ed));
  });

  // Error Apply Fix
  rootEl.querySelector('[data-apply-fix]')?.addEventListener('click', () => {
    const fix = state.workspace.error?.fix;
    if (!fix) return;
    const lines = state.workspace.code.split(/\r?\n/);
    if (fix.line >= 1 && fix.line <= lines.length) {
      lines[fix.line - 1] = fix.replacement;
      updateEditorCode(lines.join('\n'), true);
      state.workspace.error = null;
      render();
    }
  });

  // Inline ask form
  const askForm = document.getElementById('ask-form');
  if (askForm) {
    askForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('ask-input-field');
      const val = input ? input.value : '';
      const resolve = state.workspace.askResolver;
      state.workspace.askPrompt = null;
      state.workspace.askResolver = null;
      render();
      if (resolve) resolve(val);
    });
  }

  // Find inputs
  document.getElementById('find-query')?.addEventListener('input', (e) => {
    state.workspace.findQuery = e.target.value;
  });
  document.getElementById('replace-query')?.addEventListener('input', (e) => {
    state.workspace.replaceQuery = e.target.value;
  });

  // Canvas events for Velvet Creative interactivity
  const canvas = document.getElementById('velvet-canvas');
  if (canvas) {
    const mapCoords = (ev) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / (rect.width || 1);
      const scaleY = canvas.height / (rect.height || 1);
      return {
        x: Math.round((ev.clientX - rect.left) * scaleX),
        y: Math.round((ev.clientY - rect.top) * scaleY)
      };
    };
    canvas.addEventListener('click', (ev) => {
      canvas.focus();
      if (state.workspace.hasEventLoop) {
        runner.dispatchCanvasEvent('click', mapCoords(ev));
      }
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (state.workspace.hasEventLoop) {
        runner.dispatchCanvasEvent('pointermove', mapCoords(ev));
      }
    });
    canvas.addEventListener('keydown', (ev) => {
      if (!state.workspace.hasEventLoop) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) {
        ev.preventDefault();
      }
      runner.dispatchCanvasEvent('key', { key: ev.key });
    });
    canvas.addEventListener('keyup', (ev) => {
      runner.releaseKey(ev.key);
    });
  }
}

function refreshEditorOverlay() {
  const highlight = document.getElementById('editor-highlight');
  const gutter = document.getElementById('editor-gutter');
  const currentStepFrame = state.lens.trace[state.lens.traceIndex];
  const debugLine = state.workspace.showLens && currentStepFrame ? currentStepFrame.line : null;
  const errorLine = state.workspace.error?.line || null;

  if (highlight) {
    highlight.innerHTML = highlightVelvetSource(state.workspace.code, { errorLine, debugLine });
  }
  if (gutter) {
    const count = Math.max(1, state.workspace.code.split(/\r?\n/).length);
    gutter.innerHTML = Array.from({ length: count }, (_, i) => {
      const ln = i + 1;
      const cls = ['gutter-line'];
      if (errorLine === ln) cls.push('err-line');
      if (debugLine === ln) cls.push('debug-line');
      return `<span class="${cls.join(' ')}">${ln}</span>`;
    }).join('');
  }
}

function updateEditorCode(newCode, pushUndo = true) {
  state.workspace.code = newCode;
  state.workspace.isDirty = true;
  if (pushUndo) {
    const stack = state.workspace.undoStack;
    if (stack[stack.length - 1] !== newCode) {
      stack.push(newCode);
      if (stack.length > 100) stack.shift();
      state.workspace.redoStack = [];
    }
  }
  if (state.settings.autosaveEnabled && state.workspace.project.id) {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => saveCurrentProject(true), 700);
  }
}

function handleEditorKeydown(e, editor) {
  const mod = e.ctrlKey || e.metaKey;

  if (mod && e.key === '/') {
    e.preventDefault();
    toggleLineComments(editor);
    return;
  }
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    handleEditorAction('undo');
    return;
  }
  if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
    e.preventDefault();
    handleEditorAction('redo');
    return;
  }
  if (mod && e.key === ' ') {
    e.preventDefault();
    updateAutocomplete(editor, true);
    render();
    return;
  }

  // Autocomplete navigation
  if (state.workspace.autocompleteItems.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.workspace.autocompleteIdx = (state.workspace.autocompleteIdx + 1) % state.workspace.autocompleteItems.length;
      renderAutocompleteMenu();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.workspace.autocompleteIdx = (state.workspace.autocompleteIdx - 1 + state.workspace.autocompleteItems.length) % state.workspace.autocompleteItems.length;
      renderAutocompleteMenu();
      return;
    }
    if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      applyAutocomplete(state.workspace.autocompleteIdx);
      return;
    }
    if (e.key === 'Escape') {
      state.workspace.autocompleteItems = [];
      renderAutocompleteMenu();
      return;
    }
  }

  // Tab indentation
  if (e.key === 'Tab') {
    e.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const indent = ' '.repeat(state.settings.tabSize || 2);
    const val = editor.value;
    editor.value = val.slice(0, start) + indent + val.slice(end);
    editor.selectionStart = editor.selectionEnd = start + indent.length;
    updateEditorCode(editor.value, true);
    refreshEditorOverlay();
    return;
  }

  // Auto-indent on Enter
  if (e.key === 'Enter') {
    e.preventDefault();
    const start = editor.selectionStart;
    const val = editor.value;
    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    const currentLine = val.slice(lineStart, start);
    const leading = currentLine.match(/^(\s*)/)[1];
    const opensBlock = /^\s*(if|otherwise|else|repeat|while|for|count|define|function|every|when|on|as\s+long\s+as)\b/i.test(currentLine);
    const extra = opensBlock ? ' '.repeat(state.settings.tabSize || 2) : '';
    const insert = '\n' + leading + extra;
    editor.value = val.slice(0, start) + insert + val.slice(editor.selectionEnd);
    editor.selectionStart = editor.selectionEnd = start + insert.length;
    updateEditorCode(editor.value, true);
    refreshEditorOverlay();
    return;
  }

  // Auto-pair quotes & brackets
  const pairs = { '"': '"', '(': ')', '[': ']' };
  if (pairs[e.key] && editor.selectionStart === editor.selectionEnd) {
    e.preventDefault();
    const start = editor.selectionStart;
    const val = editor.value;
    editor.value = val.slice(0, start) + e.key + pairs[e.key] + val.slice(start);
    editor.selectionStart = editor.selectionEnd = start + 1;
    updateEditorCode(editor.value, true);
    refreshEditorOverlay();
  }
}

function updateAutocomplete(editor, forceShow = false) {
  const pos = editor.selectionStart;
  const lineStart = editor.value.lastIndexOf('\n', pos - 1) + 1;
  const prefix = editor.value.slice(lineStart, pos).trimStart();
  const matches = forceShow && prefix.length < 2 ? getAutocompleteMatches('re') : getAutocompleteMatches(prefix);
  state.workspace.autocompleteItems = matches;
  state.workspace.autocompleteIdx = 0;
  renderAutocompleteMenu();
}

function renderAutocompleteMenu() {
  const existing = rootEl.querySelector('.autocomplete-menu');
  if (existing) existing.remove();
  if (!state.workspace.autocompleteItems.length) return;
  const surface = rootEl.querySelector('.editor-surface');
  if (!surface) return;
  const div = document.createElement('div');
  div.className = 'autocomplete-menu';
  div.setAttribute('role', 'listbox');
  div.innerHTML = state.workspace.autocompleteItems.map((item, i) => `
    <button class="ac-item ${i === state.workspace.autocompleteIdx ? 'active' : ''}" data-ac-idx="${i}" role="option">
      <span class="ac-label">${escapeHTML(item.label)}</span>
      <span class="ac-detail">${escapeHTML(item.category)}</span>
    </button>
  `).join('');
  surface.appendChild(div);
  div.querySelectorAll('[data-ac-idx]').forEach(btn => {
    btn.addEventListener('click', () => applyAutocomplete(Number(btn.dataset.acIdx)));
  });
}

function applyAutocomplete(idx) {
  const item = state.workspace.autocompleteItems[idx];
  const editor = document.getElementById('velvet-editor');
  if (!item || !editor) return;
  const pos = editor.selectionStart;
  const lineStart = editor.value.lastIndexOf('\n', pos - 1) + 1;
  const lineText = editor.value.slice(lineStart, pos);
  const indent = lineText.match(/^(\s*)/)[1];
  const newVal = editor.value.slice(0, lineStart) + indent + item.insertText + editor.value.slice(pos);
  state.workspace.autocompleteItems = [];
  updateEditorCode(newVal, true);
  render();
  const newEditor = document.getElementById('velvet-editor');
  if (newEditor) {
    newEditor.focus();
    const cursor = lineStart + indent.length + item.insertText.length;
    newEditor.setSelectionRange(cursor, cursor);
  }
}

function toggleLineComments(editor) {
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  const lines = editor.value.split(/\r?\n/);
  let charPos = 0;
  let firstIdx = 0;
  let lastIdx = lines.length - 1;
  for (let i = 0; i < lines.length; i++) {
    const lineLen = lines[i].length + 1;
    if (charPos + lineLen > start && firstIdx === 0 && start >= charPos) firstIdx = i;
    if (charPos <= end) lastIdx = i;
    charPos += lineLen;
  }
  const allCommented = lines.slice(firstIdx, lastIdx + 1).every(l => l.trim().startsWith('#'));
  for (let i = firstIdx; i <= lastIdx; i++) {
    if (allCommented) {
      lines[i] = lines[i].replace(/^(\s*)#\s?/, '$1');
    } else {
      lines[i] = lines[i].replace(/^(\s*)/, '$1# ');
    }
  }
  updateEditorCode(lines.join('\n'), true);
  render();
}

async function handleWorkspaceAction(action) {
  switch (action) {
    case 'run':
      await runWorkspaceProgram(false);
      break;
    case 'stop':
      stopExecution();
      render();
      break;
    case 'restart':
      stopExecution();
      await runWorkspaceProgram(false);
      break;
    case 'step':
      await runWorkspaceProgram(true);
      break;
    case 'clear':
      state.workspace.output = [];
      state.workspace.error = null;
      state.workspace.graphicsCommands = [];
      render();
      break;
    case 'toggle-lens':
      state.workspace.showLens = !state.workspace.showLens;
      render();
      break;
    case 'fullscreen':
      state.workspace.fullscreen = !state.workspace.fullscreen;
      render();
      break;
    case 'new':
      if (state.workspace.isDirty) {
        openConfirmModal('Start New Program?', 'You have unsaved changes in the editor. Create a fresh blank program anyway?', () => {
          loadCodeIntoWorkspace({
            mode: state.workspace.mode,
            project: { id: null, name: 'Untitled Program', category: state.workspace.mode === 'creative' ? 'Visual art' : 'General' },
            code: state.workspace.mode === 'creative' ? DEFAULT_CREATIVE_CODE : '# New Velvet Program\nsay "Hello!"'
          });
        });
      } else {
        loadCodeIntoWorkspace({
          mode: state.workspace.mode,
          project: { id: null, name: 'Untitled Program', category: state.workspace.mode === 'creative' ? 'Visual art' : 'General' },
          code: state.workspace.mode === 'creative' ? DEFAULT_CREATIVE_CODE : '# New Velvet Program\nsay "Hello!"'
        });
      }
      break;
    case 'rename':
      openPromptModal('Rename Project', 'Enter a name for this Velvet program:', state.workspace.project.name, async (newName) => {
        if (!newName.trim()) return;
        state.workspace.project.name = newName.trim();
        await saveCurrentProject(false);
      });
      break;
    case 'save':
      await saveCurrentProject(false);
      break;
    case 'duplicate': {
      const copy = await saveProject({
        name: `${state.workspace.project.name} (Copy)`,
        category: state.workspace.project.category,
        code: state.workspace.code
      });
      state.projects = await listProjects();
      state.workspace.project = copy;
      state.workspace.isDirty = false;
      render();
      break;
    }
    case 'import':
      fileInputEl?.click();
      break;
    case 'export':
      exportProjectAsVlt({ ...state.workspace.project, code: state.workspace.code });
      break;
    case 'export-png': {
      const canvas = document.getElementById('velvet-canvas');
      exportCanvasAsPNG(canvas, `${state.workspace.project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'velvet-art'}.png`);
      break;
    }
    case 'share': {
      const encoded = encodeShareLink({ ...state.workspace.project, code: state.workspace.code });
      if (!encoded.ok) {
        openInfoModal('Share Link Too Large', encoded.reason, {
          label: 'Download .vlt File Instead',
          action: () => exportProjectAsVlt({ ...state.workspace.project, code: state.workspace.code })
        });
      } else {
        navigator.clipboard?.writeText(encoded.url).catch(() => {});
        openInfoModal(
          'Shareable Link Ready',
          `Anyone with this link can open your program without an account. Note: the link itself contains your full program code. Link copied to clipboard:\n\n${encoded.url}`
        );
      }
      break;
    }
    default:
      break;
  }
}

function handleEditorAction(action) {
  const editor = document.getElementById('velvet-editor');
  if (action === 'undo') {
    const stack = state.workspace.undoStack;
    if (stack.length > 1) {
      const current = stack.pop();
      state.workspace.redoStack.push(current);
      state.workspace.code = stack[stack.length - 1];
      state.workspace.isDirty = true;
      render();
    }
    return;
  }
  if (action === 'redo') {
    const redo = state.workspace.redoStack;
    if (redo.length > 0) {
      const next = redo.pop();
      state.workspace.undoStack.push(next);
      state.workspace.code = next;
      state.workspace.isDirty = true;
      render();
    }
    return;
  }
  if (action === 'find') {
    state.workspace.showFind = !state.workspace.showFind;
    render();
    return;
  }
  if (action === 'find-next' && editor && state.workspace.findQuery) {
    const q = state.workspace.findQuery;
    const from = editor.selectionEnd || 0;
    let idx = state.workspace.code.indexOf(q, from);
    if (idx === -1) idx = state.workspace.code.indexOf(q, 0);
    if (idx !== -1) {
      editor.focus();
      editor.setSelectionRange(idx, idx + q.length);
    }
    return;
  }
  if (action === 'replace-one' && state.workspace.findQuery) {
    const q = state.workspace.findQuery;
    const r = state.workspace.replaceQuery || '';
    const idx = state.workspace.code.indexOf(q);
    if (idx !== -1) {
      const next = state.workspace.code.slice(0, idx) + r + state.workspace.code.slice(idx + q.length);
      updateEditorCode(next, true);
      render();
    }
    return;
  }
  if (action === 'replace-all' && state.workspace.findQuery) {
    const q = state.workspace.findQuery;
    const r = state.workspace.replaceQuery || '';
    const next = state.workspace.code.split(q).join(r);
    updateEditorCode(next, true);
    render();
    return;
  }
  if (action === 'comment' && editor) {
    toggleLineComments(editor);
    return;
  }
  if (action === 'format') {
    const formatted = formatVelvetCode(state.workspace.code, state.settings.tabSize || 2);
    updateEditorCode(formatted, true);
    render();
    return;
  }
  if (action === 'font-up') {
    state.settings.fontSize = Math.min(24, (state.settings.fontSize || 15) + 1);
    saveSettings(state.settings);
    render();
    return;
  }
  if (action === 'font-down') {
    state.settings.fontSize = Math.max(12, (state.settings.fontSize || 15) - 1);
    saveSettings(state.settings);
    render();
  }
}

async function saveCurrentProject(silent = false) {
  const saved = await saveProject({
    ...state.workspace.project,
    code: state.workspace.code
  });
  state.workspace.project = saved;
  state.workspace.isDirty = false;
  state.projects = await listProjects();
  if (!silent) render();
}

function stopExecution() {
  runner.stop();
  stopLensPlayback();
  state.workspace.isRunning = false;
  state.workspace.hasEventLoop = false;
  state.workspace.askPrompt = null;
  if (state.workspace.askResolver) {
    state.workspace.askResolver('');
    state.workspace.askResolver = null;
  }
}

async function runWorkspaceProgram(stepMode = false) {
  stopExecution();
  state.workspace.isRunning = true;
  state.workspace.output = [];
  state.workspace.error = null;
  state.workspace.graphicsCommands = [];
  if (stepMode) state.workspace.showLens = true;

  const hasGfxHints = /\b(draw|background|canvas|fill|stroke|every\s+frame)\b/i.test(state.workspace.code);
  if (hasGfxHints) state.workspace.rightTab = 'canvas';
  else if (state.workspace.mode === 'studio') state.workspace.rightTab = 'output';

  render();

  try {
    const result = await runner.run(state.workspace.code, {
      recordTrace: true,
      onOutput: (line) => {
        state.workspace.output.push(line);
        const consoleEl = rootEl.querySelector('.console-lines');
        if (consoleEl) {
          const div = document.createElement('div');
          div.className = 'console-line';
          div.textContent = line;
          consoleEl.appendChild(div);
        }
      },
      onInput: (promptText) => {
        return new Promise((resolve) => {
          state.workspace.rightTab = 'output';
          state.workspace.askPrompt = promptText;
          state.workspace.askResolver = resolve;
          render();
          document.getElementById('ask-input-field')?.focus();
        });
      },
      onGraphicsDelta: (delta) => {
        if (delta.newCommands?.length) {
          for (const cmd of delta.newCommands) {
            if (cmd.type === 'background' || cmd.type === 'clear') {
              state.workspace.graphicsCommands = [cmd];
            } else {
              state.workspace.graphicsCommands.push(cmd);
            }
          }
        }
        if (delta.canvasState) state.workspace.canvasState = delta.canvasState;
        if (delta.output) state.workspace.output = delta.output;
        drawWorkspaceCanvas();
      }
    });

    state.workspace.isRunning = false;
    state.workspace.hasEventLoop = Boolean(result.hasEventHandlers);
    state.workspace.output = result.output;
    state.workspace.graphicsCommands = result.graphicsCommands || [];
    state.workspace.canvasState = result.canvasState || state.workspace.canvasState;
    state.lens.trace = result.trace || [];
    state.lens.traceTruncated = Boolean(result.traceTruncated);
    state.lens.maxTraceSteps = result.maxTraceSteps || 1500;
    state.lens.traceIndex = stepMode ? 0 : Math.max(0, state.lens.trace.length - 1);

    if (stepMode && state.lens.trace.length > 0) {
      applyLensFrameAtIndex(0);
    } else {
      render();
    }
  } catch (err) {
    state.workspace.isRunning = false;
    state.workspace.hasEventLoop = false;
    if (!(err instanceof CancelledError)) {
      state.workspace.error = err instanceof VelvetError ? err.toJSON() : {
        category: 'Runtime Error',
        line: 1,
        plainEnglish: err.message
      };
    }
    render();
  }
}

function drawWorkspaceCanvas() {
  const canvas = document.getElementById('velvet-canvas');
  if (canvas) {
    renderGraphicsCommands(canvas, state.workspace.graphicsCommands, state.workspace.canvasState);
  }
}

/* ---------------- LENS & TIME-TRAVEL DEBUGGER ---------------- */
function renderLensIntoContainer() {
  const container = document.getElementById('lens-container');
  if (!container) return;
  renderLensPanel(container, { ...state.lens, source: state.workspace.code }, {
    onTabChange: (tab) => {
      state.lens.lensTab = tab;
      renderLensIntoContainer();
    },
    onDebugAction: (action) => {
      const lastIdx = Math.max(0, state.lens.trace.length - 1);
      if (action === 'first') applyLensFrameAtIndex(0);
      else if (action === 'prev') applyLensFrameAtIndex(Math.max(0, state.lens.traceIndex - 1));
      else if (action === 'next') applyLensFrameAtIndex(Math.min(lastIdx, state.lens.traceIndex + 1));
      else if (action === 'last') applyLensFrameAtIndex(lastIdx);
      else if (action === 'restart') {
        stopLensPlayback();
        applyLensFrameAtIndex(0);
      } else if (action === 'play') {
        startLensPlayback();
      } else if (action === 'pause') {
        stopLensPlayback();
        renderLensIntoContainer();
      }
    },
    onSeek: (idx) => {
      stopLensPlayback();
      applyLensFrameAtIndex(idx);
    },
    onSpeedChange: (speed) => {
      state.lens.playSpeed = speed;
      if (state.lens.isPlaying) {
        stopLensPlayback();
        startLensPlayback();
      }
    },
    onToggleExpand: (pathKey) => {
      if (state.lens.expandedPaths.has(pathKey)) state.lens.expandedPaths.delete(pathKey);
      else state.lens.expandedPaths.add(pathKey);
      renderLensIntoContainer();
    },
    onTranslateLang: (lang) => {
      state.lens.translateLang = lang;
      renderLensIntoContainer();
    }
  });
}

function applyLensFrameAtIndex(idx) {
  const frame = state.lens.trace[idx];
  if (!frame) return;
  state.lens.traceIndex = idx;
  // Restore exact recorded output and canvas graphics for time-travel fidelity!
  state.workspace.output = [...frame.output];
  state.workspace.graphicsCommands = [...frame.graphicsCommands];
  state.workspace.canvasState = { ...frame.canvasState };
  render();
}

function startLensPlayback() {
  stopLensPlayback();
  if (!state.lens.trace.length) return;
  if (state.lens.traceIndex >= state.lens.trace.length - 1) {
    state.lens.traceIndex = 0;
  }
  state.lens.isPlaying = true;
  const intervalMs = Math.max(80, Math.round(520 / (state.lens.playSpeed || 1)));
  state.lens.playTimer = setInterval(() => {
    if (state.lens.traceIndex >= state.lens.trace.length - 1) {
      stopLensPlayback();
      renderLensIntoContainer();
      return;
    }
    applyLensFrameAtIndex(state.lens.traceIndex + 1);
  }, intervalMs);
  renderLensIntoContainer();
}

function stopLensPlayback() {
  state.lens.isPlaying = false;
  if (state.lens.playTimer) {
    clearInterval(state.lens.playTimer);
    state.lens.playTimer = null;
  }
}

/* ---------------- ACADEMY ---------------- */
function findLessonById(id) {
  for (const ch of ACADEMY_CHAPTERS) {
    const l = ch.lessons.find(x => x.id === id);
    if (l) return { chapter: ch, lesson: l };
  }
  return { chapter: ACADEMY_CHAPTERS[0], lesson: ACADEMY_CHAPTERS[0].lessons[0] };
}

function bindAcademyEvents() {
  const { chapter, lesson } = findLessonById(state.academy.selectedLessonId);

  const codeBox = document.getElementById('ac-code-box');
  codeBox?.addEventListener('input', () => {
    if (state.academy.activeTab === 'exercise') state.academy.exerciseCode = codeBox.value;
    else state.academy.challengeCode = codeBox.value;
  });

  const openLesson = (lessonObj) => {
    state.academy.selectedLessonId = lessonObj.id;
    state.academy.exerciseCode = lessonObj.starterCode;
    state.academy.challengeCode = lessonObj.challengeStarter;
    state.academy.activeTab = 'exercise';
    state.academy.showHintIdx = 0;
    state.academy.exerciseFeedback = null;
    state.academy.challengeFeedback = null;
    render();
    document.getElementById('academy-lesson-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  rootEl.querySelectorAll('[data-ac-chapter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const chNum = Number(btn.dataset.acChapter);
      const ch = ACADEMY_CHAPTERS.find(c => c.chapter === chNum);
      if (ch?.lessons[0]) {
        openLesson(ch.lessons[0]);
      }
    });
  });

  rootEl.querySelectorAll('[data-ac-lesson]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = findLessonById(btn.dataset.acLesson);
      openLesson(next.lesson);
    });
  });

  rootEl.querySelectorAll('[data-ac-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.academy.activeTab = btn.dataset.acTab;
      render();
    });
  });

  rootEl.querySelector('[data-ac-hint]')?.addEventListener('click', () => {
    state.academy.showHintIdx = Math.min(lesson.hints.length, state.academy.showHintIdx + 1);
    render();
  });

  rootEl.querySelectorAll('[data-ac-reset]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.acReset === 'exercise') {
        state.academy.exerciseCode = lesson.starterCode;
        state.academy.exerciseFeedback = null;
      } else {
        state.academy.challengeCode = lesson.challengeStarter;
        state.academy.challengeFeedback = null;
      }
      render();
    });
  });

  rootEl.querySelector('[data-ac-try-example]')?.addEventListener('click', () => {
    loadCodeIntoWorkspace({
      mode: chapter.chapter === 10 ? 'creative' : 'studio',
      project: { id: null, name: `Example: ${lesson.title}`, category: `Chapter ${chapter.chapter}` },
      code: lesson.example,
      openLens: true
    });
    runWorkspaceProgram(false);
  });

  rootEl.querySelector('[data-ac-inspect-lens]')?.addEventListener('click', () => {
    const code = state.academy.activeTab === 'exercise' ? state.academy.exerciseCode : state.academy.challengeCode;
    loadCodeIntoWorkspace({
      mode: chapter.chapter === 10 ? 'creative' : 'studio',
      project: { id: null, name: lesson.title, category: `Academy Ch.${chapter.chapter}` },
      code,
      openLens: true
    });
    runWorkspaceProgram(false);
  });

  rootEl.querySelectorAll('[data-ac-check]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.acCheck;
      const src = kind === 'exercise' ? state.academy.exerciseCode : state.academy.challengeCode;
      const validator = kind === 'exercise' ? lesson.validateExercise : lesson.validateChallenge;
      const fbKey = kind === 'exercise' ? 'exerciseFeedback' : 'challengeFeedback';

      try {
        const res = await runner.run(src, {
          presetInputs: lesson.presetInputs || null,
          recordTrace: false
        });
        const check = validator(res, src);
        state.academy[fbKey] = { ...check, output: res.output };
        if (check.passed) {
          await recordAcademyCompletion(lesson.id, kind, chapter.chapter);
        }
      } catch (err) {
        state.academy[fbKey] = {
          passed: false,
          error: err instanceof VelvetError ? err.toJSON() : { category: 'Error', line: 1, plainEnglish: err.message }
        };
      }
      render();
    });
  });
}

async function recordAcademyCompletion(lessonId, kind, chapterNum) {
  const p = state.academy.progress;
  let gained = 0;
  if (kind === 'exercise' && !p.completedExercises.includes(lessonId)) {
    p.completedExercises.push(lessonId);
    gained += 25;
  }
  if (kind === 'challenge' && !p.completedChallenges.includes(lessonId)) {
    p.completedChallenges.push(lessonId);
    gained += 35;
  }
  if (!p.completedLessons.includes(lessonId)) {
    p.completedLessons.push(lessonId);
  }
  p.currentChapter = Math.max(p.currentChapter || 1, chapterNum);
  if (state.settings.gamificationEnabled) {
    p.xp += gained;
    if (p.completedLessons.length >= 1 && !p.achievements.includes('First Steps')) {
      p.achievements.push('First Steps');
    }
    if (p.completedLessons.length >= 10 && !p.achievements.includes('Ten Lessons')) {
      p.achievements.push('Ten Lessons');
    }
    if (p.completedChallenges.length >= 5 && !p.achievements.includes('Problem Solver')) {
      p.achievements.push('Problem Solver');
    }
  }
  await saveAcademyProgress(p);
}

/* ---------------- LIBRARY ---------------- */
function bindLibraryEvents() {
  bindSharedActionButtons();

  document.getElementById('lib-search')?.addEventListener('input', (e) => {
    state.library.search = e.target.value;
    render();
    const el = document.getElementById('lib-search');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });

  rootEl.querySelectorAll('[data-lib-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.library.tab = btn.dataset.libTab;
      render();
    });
  });

  rootEl.querySelectorAll('[data-lib-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.library.category = btn.dataset.libCat;
      render();
    });
  });

  rootEl.querySelector('[data-lib-import]')?.addEventListener('click', () => fileInputEl?.click());
  rootEl.querySelectorAll('[data-lib-new]').forEach(btn => {
    btn.addEventListener('click', () => {
      loadCodeIntoWorkspace({
        mode: 'studio',
        project: { id: null, name: 'Untitled Program', category: 'General' },
        code: '# New Velvet Program\nsay "Hello, world!"'
      });
    });
  });

  rootEl.querySelectorAll('[data-open-template]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tpl = PROJECT_TEMPLATES.find(t => t.id === btn.dataset.openTemplate);
      if (!tpl) return;
      const saved = await saveProject({
        name: tpl.title,
        category: tpl.category,
        code: tpl.code
      });
      state.projects = await listProjects();
      loadCodeIntoWorkspace({
        mode: tpl.category === 'Visual art' || tpl.category === 'Animation' || tpl.category === 'Games' ? 'creative' : 'studio',
        project: saved,
        code: saved.code
      });
    });
  });

  rootEl.querySelectorAll('[data-proj-open]').forEach(btn => {
    btn.addEventListener('click', () => {
      const proj = state.projects.find(p => p.id === btn.dataset.projOpen);
      if (!proj) return;
      loadCodeIntoWorkspace({
        mode: proj.code.includes('draw ') || proj.code.includes('background') ? 'creative' : 'studio',
        project: proj,
        code: proj.code
      });
    });
  });

  rootEl.querySelectorAll('[data-proj-rename]').forEach(btn => {
    btn.addEventListener('click', () => {
      const proj = state.projects.find(p => p.id === btn.dataset.projRename);
      if (!proj) return;
      openPromptModal('Rename Project', 'New project title:', proj.name, async (name) => {
        if (!name.trim()) return;
        await saveProject({ ...proj, name: name.trim() });
        state.projects = await listProjects();
        render();
      });
    });
  });

  rootEl.querySelectorAll('[data-proj-dup]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const proj = state.projects.find(p => p.id === btn.dataset.projDup);
      if (!proj) return;
      await saveProject({ name: `${proj.name} (Copy)`, category: proj.category, code: proj.code });
      state.projects = await listProjects();
      render();
    });
  });

  rootEl.querySelectorAll('[data-proj-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const proj = state.projects.find(p => p.id === btn.dataset.projDel);
      if (!proj) return;
      openConfirmModal('Delete Project?', `Permanently delete "${proj.name}" from browser storage?`, async () => {
        await deleteProject(proj.id);
        state.projects = await listProjects();
        render();
      });
    });
  });
}

/* ---------------- DOCS ---------------- */
function bindDocsEvents() {
  document.getElementById('docs-search')?.addEventListener('input', (e) => {
    state.docs.search = e.target.value;
    render();
    const el = document.getElementById('docs-search');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });

  rootEl.querySelectorAll('[data-doc-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.docs.activeId = btn.dataset.docId;
      document.getElementById(`doc-${btn.dataset.docId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  rootEl.querySelectorAll('[data-doc-run]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = DOC_SECTIONS.find(s => s.id === btn.dataset.docRun);
      if (!sec?.example) return;
      loadCodeIntoWorkspace({
        mode: sec.example.includes('draw ') || sec.example.includes('background') ? 'creative' : 'studio',
        project: { id: null, name: sec.title, category: 'Docs Example' },
        code: sec.example
      });
      runWorkspaceProgram(false);
    });
  });
}

/* ---------------- MODALS & COMMAND PALETTE ---------------- */
function closeModal() {
  state.modal = null;
  renderModal();
}

function openCommandPalette() {
  state.modal = { type: 'palette', query: '', activeIdx: 0 };
  renderModal();
  document.getElementById('palette-search-input')?.focus();
}

function openSettingsModal() {
  state.modal = { type: 'settings' };
  renderModal();
}

function openConfirmModal(title, message, onConfirm) {
  state.modal = { type: 'confirm', title, message, onConfirm };
  renderModal();
}

function openPromptModal(title, message, initialValue, onSubmit) {
  state.modal = { type: 'prompt', title, message, value: initialValue || '', onSubmit };
  renderModal();
  document.getElementById('modal-prompt-input')?.focus();
}

function openInfoModal(title, message, extraAction = null) {
  state.modal = { type: 'info', title, message, extraAction };
  renderModal();
}

function getPaletteCommands() {
  return [
    { label: 'Create new project', shortcut: '', run: () => handleWorkspaceAction('new') },
    { label: 'Open project library', shortcut: '', run: () => navigate('library') },
    { label: 'Save current project', shortcut: 'Ctrl+S', run: () => saveCurrentProject(false) },
    { label: 'Run program', shortcut: 'Ctrl+Enter', run: () => { if (state.route !== 'studio' && state.route !== 'creative') navigate('studio'); runWorkspaceProgram(false); } },
    { label: 'Stop execution', shortcut: '', run: () => { stopExecution(); render(); } },
    { label: 'Open Velvet Lens', shortcut: '', run: () => { state.workspace.showLens = true; if (state.route !== 'studio' && state.route !== 'creative') navigate('studio'); else render(); } },
    { label: 'Open Velvet Academy', shortcut: '', run: () => navigate('academy') },
    { label: 'Open Velvet Creative', shortcut: '', run: () => navigate('creative') },
    { label: 'Open Documentation', shortcut: '', run: () => navigate('docs') },
    { label: 'Toggle fullscreen editor', shortcut: '', run: () => { state.workspace.fullscreen = !state.workspace.fullscreen; if (state.route !== 'studio' && state.route !== 'creative') navigate('studio'); else render(); } },
    { label: 'Increase editor font size', shortcut: '', run: () => handleEditorAction('font-up') },
    { label: 'Decrease editor font size', shortcut: '', run: () => handleEditorAction('font-down') },
    { label: 'Open Settings', shortcut: '', run: () => openSettingsModal() }
  ];
}

function renderModal() {
  if (!modalEl) return;
  if (!state.modal) {
    modalEl.innerHTML = '';
    return;
  }

  const m = state.modal;

  if (m.type === 'palette') {
    const q = (m.query || '').toLowerCase();
    const cmds = getPaletteCommands().filter(c => c.label.toLowerCase().includes(q));
    modalEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Command Palette">
          <input type="text" id="palette-search-input" class="palette-input" placeholder="Type a command..." value="${escapeHTML(m.query || '')}" />
          <div class="palette-list" role="listbox">
            ${cmds.length === 0 ? '<div class="muted" style="padding:14px 18px;">No matching commands.</div>' : ''}
            ${cmds.map((c, i) => `
              <button class="palette-item ${i === m.activeIdx ? 'active' : ''}" data-pal-idx="${i}">
                <span>${escapeHTML(c.label)}</span>
                ${c.shortcut ? `<span class="kbd">${escapeHTML(c.shortcut)}</span>` : ''}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    const input = document.getElementById('palette-search-input');
    input?.addEventListener('input', () => {
      m.query = input.value;
      m.activeIdx = 0;
      renderModal();
      const refocused = document.getElementById('palette-search-input');
      refocused?.focus();
      refocused?.setSelectionRange(refocused.value.length, refocused.value.length);
    });
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && cmds.length) {
        e.preventDefault();
        m.activeIdx = (m.activeIdx + 1) % cmds.length;
        renderModal();
        document.getElementById('palette-search-input')?.focus();
      } else if (e.key === 'ArrowUp' && cmds.length) {
        e.preventDefault();
        m.activeIdx = (m.activeIdx - 1 + cmds.length) % cmds.length;
        renderModal();
        document.getElementById('palette-search-input')?.focus();
      } else if (e.key === 'Enter' && cmds[m.activeIdx]) {
        e.preventDefault();
        const chosen = cmds[m.activeIdx];
        closeModal();
        chosen.run();
      }
    });
    modalEl.querySelectorAll('[data-pal-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = cmds[Number(btn.dataset.palIdx)];
        closeModal();
        chosen?.run();
      });
    });
  } else if (m.type === 'settings') {
    const s = state.settings;
    modalEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
          <div class="modal-header">
            <h2 id="settings-title" style="font-size:1.3rem;margin:0;">Settings</h2>
            <button class="btn btn-sm" data-close-modal>Close</button>
          </div>
          <div class="modal-body">
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>Editor font size (${s.fontSize}px)</span>
              <input type="range" id="set-fontsize" min="12" max="24" value="${s.fontSize}" />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>Indentation size</span>
              <select id="set-tabsize" class="btn btn-sm">
                <option value="2" ${s.tabSize === 2 ? 'selected' : ''}>2 spaces</option>
                <option value="4" ${s.tabSize === 4 ? 'selected' : ''}>4 spaces</option>
              </select>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>Enable Academy XP &amp; milestones</span>
              <input type="checkbox" id="set-gamification" ${s.gamificationEnabled ? 'checked' : ''} />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>Autosave locally while editing</span>
              <input type="checkbox" id="set-autosave" ${s.autosaveEnabled ? 'checked' : ''} />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;">
              <span>Reduced motion</span>
              <input type="checkbox" id="set-motion" ${s.reducedMotion ? 'checked' : ''} />
            </label>
          </div>
        </div>
      </div>
    `;
    document.getElementById('set-fontsize')?.addEventListener('input', (e) => {
      state.settings.fontSize = Number(e.target.value);
      saveSettings(state.settings);
      render();
    });
    document.getElementById('set-tabsize')?.addEventListener('change', (e) => {
      state.settings.tabSize = Number(e.target.value);
      saveSettings(state.settings);
    });
    document.getElementById('set-gamification')?.addEventListener('change', (e) => {
      state.settings.gamificationEnabled = e.target.checked;
      saveSettings(state.settings);
      render();
    });
    document.getElementById('set-autosave')?.addEventListener('change', (e) => {
      state.settings.autosaveEnabled = e.target.checked;
      saveSettings(state.settings);
    });
    document.getElementById('set-motion')?.addEventListener('change', (e) => {
      state.settings.reducedMotion = e.target.checked;
      saveSettings(state.settings);
      applyVisualSettings();
    });
  } else if (m.type === 'confirm') {
    modalEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div class="modal-header">
            <h2 id="confirm-title" style="font-size:1.3rem;margin:0;">${escapeHTML(m.title)}</h2>
            <button class="btn btn-sm" data-close-modal>Cancel</button>
          </div>
          <div class="modal-body">
            <p style="margin:0;">${escapeHTML(m.message)}</p>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button class="btn" data-close-modal>Cancel</button>
              <button class="btn btn-danger" id="modal-confirm-ok">Confirm</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.getElementById('modal-confirm-ok')?.addEventListener('click', () => {
      const fn = m.onConfirm;
      closeModal();
      fn?.();
    });
  } else if (m.type === 'prompt') {
    modalEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <form class="modal-panel" id="modal-prompt-form" role="dialog" aria-modal="true" aria-labelledby="prompt-title">
          <div class="modal-header">
            <h2 id="prompt-title" style="font-size:1.3rem;margin:0;">${escapeHTML(m.title)}</h2>
            <button type="button" class="btn btn-sm" data-close-modal>Cancel</button>
          </div>
          <div class="modal-body">
            <label for="modal-prompt-input">${escapeHTML(m.message)}</label>
            <input id="modal-prompt-input" type="text" class="search-input" value="${escapeHTML(m.value)}" />
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button type="button" class="btn" data-close-modal>Cancel</button>
              <button type="submit" class="btn btn-primary">Save</button>
            </div>
          </div>
        </form>
      </div>
    `;
    document.getElementById('modal-prompt-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('modal-prompt-input')?.value || '';
      const fn = m.onSubmit;
      closeModal();
      fn?.(val);
    });
  } else if (m.type === 'info') {
    modalEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="info-title">
          <div class="modal-header">
            <h2 id="info-title" style="font-size:1.3rem;margin:0;">${escapeHTML(m.title)}</h2>
            <button class="btn btn-sm" data-close-modal>Close</button>
          </div>
          <div class="modal-body">
            <p style="margin:0;white-space:pre-wrap;word-break:break-word;">${escapeHTML(m.message)}</p>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              ${m.extraAction ? `<button class="btn" id="modal-extra-btn">${escapeHTML(m.extraAction.label)}</button>` : ''}
              <button class="btn btn-primary" data-close-modal>OK</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.getElementById('modal-extra-btn')?.addEventListener('click', () => {
      const fn = m.extraAction?.action;
      closeModal();
      fn?.();
    });
  }

  modalEl.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', closeModal));
  modalEl.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
}
