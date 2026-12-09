import { escapeHTML, highlightVelvetSource } from './highlighter.js';
import { OFFICIAL_EXAMPLES, PROJECT_TEMPLATES } from '../data/examples.js';
import { ACADEMY_CHAPTERS } from '../data/academy.js';
import { DOC_SECTIONS } from '../data/docs.js';

export function renderHomeView(homeDemoState) {
  const demoOutput = homeDemoState.error
    ? `<span style="color:var(--error);">${escapeHTML(homeDemoState.error)}</span>`
    : homeDemoState.output.length
    ? escapeHTML(homeDemoState.output.join('\n'))
    : '<span class="muted">Press Run to execute this live Velvet program...</span>';

  const featuredExamples = OFFICIAL_EXAMPLES.slice(0, 6);

  return `
    <div class="page-container">
      <section class="hero-grid" aria-labelledby="hero-title">
        <div>
          <span class="eyebrow">v0.1.0 · Open Source · Browser &amp; Terminal</span>
          <h1 id="hero-title" class="hero-title">velvet.</h1>
          <p class="hero-tagline">Code in your own words.</p>
          <p class="hero-desc">
            An expressive programming language that makes computational thinking accessible through familiar words, visual explanations and creative exploration.
          </p>
          <div class="hero-actions">
            <button class="btn btn-primary" data-nav="studio">Start coding</button>
            <button class="btn" data-nav="academy">Learn Velvet</button>
            <button class="btn btn-ghost" data-nav="creative">Explore Creative</button>
          </div>
        </div>

        <div class="demo-box" aria-label="Interactive Velvet demonstration">
          <div class="demo-header">
            <span style="font-size:0.82rem;color:var(--text-secondary);">Live Engine · hello.vlt</span>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-sm btn-primary" data-home-run>Run</button>
              <button class="btn btn-sm" data-home-open-studio>Open in Studio</button>
            </div>
          </div>
          <label for="home-demo-editor" class="skip-link">Interactive Velvet demonstration code</label>
          <textarea id="home-demo-editor" class="demo-code" spellcheck="false">${escapeHTML(homeDemoState.code)}</textarea>
          <div class="demo-output" aria-live="polite">${demoOutput}</div>
        </div>
      </section>

      <section class="home-section">
        <span class="eyebrow">Natural-Language Architecture</span>
        <h2 class="section-heading">Express the same idea in the phrasing that feels natural.</h2>
        <p class="muted" style="max-width:65ch;">
          Velvet normalises structured English patterns into a deterministic Abstract Syntax Tree — never guessing ambiguously and never relying on AI.
        </p>
        <div class="compare-grid">
          <div class="editorial-card">
            <span class="eyebrow">Velvet</span>
            <pre class="code-snippet">remember 10 as score
add 5 to score

if score is greater than 12
  say "Milestone reached: " + score
end</pre>
          </div>
          <div class="editorial-card">
            <span class="eyebrow">Equivalent Phrasings</span>
            <pre class="code-snippet">let score be 10
increase score by 5

if score &gt; 12
  display "Milestone reached: " + score
end</pre>
          </div>
        </div>
      </section>

      <section class="home-section">
        <span class="eyebrow">Inside the Ecosystem</span>
        <h2 class="section-heading">Built to make execution visible, calm, and creative.</h2>
        <div class="feature-grid">
          <article class="editorial-card">
            <h3 style="font-size:1.45rem;margin-bottom:8px;">Velvet Lens</h3>
            <p class="muted" style="font-size:0.92rem;">
              Watch every line unfold in plain English with Thought Mode, inspect changing variables in Memory Mode, travel backward in time, or translate to Python and JavaScript.
            </p>
            <button class="btn btn-sm" data-nav="studio">Open Studio + Lens</button>
          </article>
          <article class="editorial-card">
            <h3 style="font-size:1.45rem;margin-bottom:8px;">Velvet Creative</h3>
            <p class="muted" style="font-size:0.92rem;">
              Compose geometric art, orbital animations, branching stories, and keyboard-driven arcade games directly on the canvas — and export PNG artwork.
            </p>
            <button class="btn btn-sm" data-nav="creative">Open Creative</button>
          </article>
          <article class="editorial-card">
            <h3 style="font-size:1.45rem;margin-bottom:8px;">Velvet Academy</h3>
            <p class="muted" style="font-size:0.92rem;">
              Twelve structured chapters teaching computational thinking through runnable examples, interactive exercises, and behaviour-based checks.
            </p>
            <button class="btn btn-sm" data-nav="academy">Start Chapter 1</button>
          </article>
        </div>
      </section>

      <section class="home-section">
        <span class="eyebrow">Executable Gallery</span>
        <h2 class="section-heading">Try a program right away.</h2>
        <div class="gallery-grid">
          ${featuredExamples.map(ex => `
            <article class="editorial-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
              <div>
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:6px;">
                  <span class="badge">${escapeHTML(ex.category)}</span>
                  <span class="muted" style="font-size:0.76rem;">${escapeHTML(ex.difficulty)}</span>
                </div>
                <h3 style="font-size:1.3rem;margin-bottom:6px;">${escapeHTML(ex.title)}</h3>
                <p class="muted" style="font-size:0.86rem;margin:0;">${escapeHTML(ex.description)}</p>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-sm btn-primary" data-open-example="${escapeHTML(ex.id)}" data-run-now="true">Run</button>
                <button class="btn btn-sm" data-open-example="${escapeHTML(ex.id)}">Open</button>
              </div>
            </article>
          `).join('')}
        </div>
      </section>

      <section class="home-section">
        <div class="editorial-card" style="display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap;">
          <div style="max-width:62ch;">
            <span class="eyebrow">Open-Source Philosophy</span>
            <h2 style="font-size:1.85rem;margin-bottom:8px;">Independent, offline-capable, and MIT licensed.</h2>
            <p class="muted" style="margin:0;">
              Velvet runs locally in your browser and terminal with zero telemetry, zero accounts, and zero paid services. Read the documentation or run <code>.vlt</code> files from Node.js.
            </p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-primary" data-nav="studio">Launch Studio</button>
            <button class="btn" data-nav="docs">Read Documentation</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

export function renderWorkspaceView(ws) {
  const {
    mode = 'studio', // 'studio' | 'creative'
    project,
    code,
    isDirty,
    isRunning,
    hasEventLoop,
    rightTab,
    showLens,
    showFind,
    fullscreen,
    output,
    askPrompt,
    error,
    debugLine,
    sharedBanner,
    autocompleteItems,
    autocompleteIdx,
    fontSize
  } = ws;

  const lineCount = Math.max(1, String(code).split(/\r?\n/).length);
  const errorLine = error?.line || null;
  const gutterHtml = Array.from({ length: lineCount }, (_, i) => {
    const ln = i + 1;
    const cls = ['gutter-line'];
    if (errorLine === ln) cls.push('err-line');
    if (debugLine === ln) cls.push('debug-line');
    return `<span class="${cls.join(' ')}">${ln}</span>`;
  }).join('');

  const highlightedHtml = highlightVelvetSource(code, { errorLine, debugLine });

  return `
    <div class="workspace-shell ${fullscreen ? 'distraction-free' : ''}" style="--editor-font-size:${fontSize}px;">
      ${sharedBanner ? `
        <div class="shared-banner" role="status">
          <span><strong>Shared link loaded:</strong> Code is shown for review and was <em>not</em> executed automatically. Note: shared links contain your program data in the URL.</span>
          <button class="btn btn-sm" data-dismiss-shared>Dismiss</button>
        </div>
      ` : ''}

      <div class="workspace-toolbar" role="toolbar" aria-label="Workspace controls">
        <div class="toolbar-group">
          <div class="project-title-pill">
            ${isDirty ? '<span class="unsaved-dot" title="Unsaved changes" aria-label="Unsaved changes"></span>' : ''}
            <strong>${escapeHTML(project.name)}</strong>
            <span class="muted" style="font-size:0.75rem;">${escapeHTML(project.category || 'General')}</span>
          </div>
          <button class="btn btn-sm" data-ws="new" title="New blank project">New</button>
          <button class="btn btn-sm" data-ws="rename">Rename</button>
          <button class="btn btn-sm" data-ws="save" title="Save locally (Ctrl+S)">Save</button>
          <button class="btn btn-sm" data-ws="duplicate">Duplicate</button>
          <button class="btn btn-sm" data-nav="library">Open</button>
          <button class="btn btn-sm" data-ws="import">Import .vlt</button>
          <button class="btn btn-sm" data-ws="export">Export .vlt</button>
          <button class="btn btn-sm" data-ws="share">Share link</button>
        </div>

        <div class="toolbar-group">
          <button class="btn btn-sm btn-primary" data-ws="run" ${isRunning && !hasEventLoop ? 'disabled' : ''}>Run</button>
          <button class="btn btn-sm btn-danger" data-ws="stop" ${!isRunning && !hasEventLoop ? 'disabled' : ''}>Stop</button>
          <button class="btn btn-sm" data-ws="restart">Restart</button>
          <button class="btn btn-sm" data-ws="step">Step</button>
          <button class="btn btn-sm" data-ws="clear">Clear</button>
          <button class="btn btn-sm ${showLens ? 'btn-primary' : ''}" data-ws="toggle-lens" aria-pressed="${showLens}">
            ${showLens ? 'Hide Lens' : 'Open Lens'}
          </button>
          <button class="btn btn-sm" data-ws="fullscreen" aria-pressed="${fullscreen}" title="Toggle distraction-free mode">
            ${fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
        </div>
      </div>

      <div class="workspace-grid ${showLens ? 'with-lens' : ''}">
        <!-- Editor Pane -->
        <section class="pane" aria-label="Code editor">
          <div class="pane-header">
            <span class="pane-title">${mode === 'creative' ? 'Creative Script (.vlt)' : 'Editor (.vlt)'}</span>
            <div class="toolbar-group">
              <button class="btn btn-ghost btn-sm" data-ed="undo" title="Undo">Undo</button>
              <button class="btn btn-ghost btn-sm" data-ed="redo" title="Redo">Redo</button>
              <button class="btn btn-ghost btn-sm" data-ed="find" title="Find and replace">Find</button>
              <button class="btn btn-ghost btn-sm" data-ed="comment" title="Toggle comment (Ctrl+/)"># Comment</button>
              <button class="btn btn-ghost btn-sm" data-ed="format" title="Format indentation">Format</button>
              <button class="btn btn-ghost btn-sm" data-ed="font-down" aria-label="Decrease code font size">A-</button>
              <button class="btn btn-ghost btn-sm" data-ed="font-up" aria-label="Increase code font size">A+</button>
            </div>
          </div>

          ${showFind ? `
            <div class="find-bar">
              <input type="text" id="find-query" placeholder="Find..." value="${escapeHTML(ws.findQuery || '')}" aria-label="Find text" />
              <input type="text" id="replace-query" placeholder="Replace with..." value="${escapeHTML(ws.replaceQuery || '')}" aria-label="Replace text" />
              <button class="btn btn-sm" data-ed="find-next">Find Next</button>
              <button class="btn btn-sm" data-ed="replace-one">Replace</button>
              <button class="btn btn-sm" data-ed="replace-all">Replace All</button>
              <button class="btn btn-ghost btn-sm" data-ed="find">Close</button>
            </div>
          ` : ''}

          <div class="editor-wrap">
            <div class="editor-gutter" id="editor-gutter" aria-hidden="true">${gutterHtml}</div>
            <div class="editor-surface">
              <pre class="editor-highlight" id="editor-highlight" aria-hidden="true">${highlightedHtml}</pre>
              <textarea
                id="velvet-editor"
                class="editor-textarea"
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
                aria-label="Velvet source code editor"
              >${escapeHTML(code)}</textarea>
              ${autocompleteItems.length ? `
                <div class="autocomplete-menu" role="listbox" aria-label="Grammar suggestions">
                  ${autocompleteItems.map((item, i) => `
                    <button class="ac-item ${i === autocompleteIdx ? 'active' : ''}" data-ac-idx="${i}" role="option" aria-selected="${i === autocompleteIdx}">
                      <span class="ac-label">${escapeHTML(item.label)}</span>
                      <span class="ac-detail">${escapeHTML(item.category)}</span>
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          </div>
        </section>

        <!-- Output & Canvas Pane -->
        <section class="pane right-stack" aria-label="Program output and canvas">
          <div class="pane-header">
            <div class="panel-tabs" role="tablist">
              <button class="tab-btn ${rightTab === 'output' ? 'active' : ''}" data-right-tab="output" role="tab" aria-selected="${rightTab === 'output'}">
                Output ${output.length ? `(${output.length})` : ''}
              </button>
              <button class="tab-btn ${rightTab === 'canvas' ? 'active' : ''}" data-right-tab="canvas" role="tab" aria-selected="${rightTab === 'canvas'}">
                Canvas
              </button>
            </div>
            <div class="toolbar-group">
              ${rightTab === 'canvas' ? `<button class="btn btn-sm" data-ws="export-png">Export PNG</button>` : ''}
            </div>
          </div>

          <div class="output-body" style="${rightTab === 'output' ? '' : 'display:none;'}">
            ${askPrompt !== null ? `
              <form class="ask-prompt-box" id="ask-form">
                <label for="ask-input-field"><strong>Program asks:</strong> ${escapeHTML(askPrompt)}</label>
                <div class="ask-input-row">
                  <input id="ask-input-field" type="text" placeholder="Type your reply and press Enter..." autofocus />
                  <button type="submit" class="btn btn-primary btn-sm">Send</button>
                </div>
              </form>
            ` : ''}

            ${error ? renderErrorCard(error) : ''}

            <div class="console-lines" aria-live="polite">
              ${output.length
                ? output.map(line => `<div class="console-line">${escapeHTML(line)}</div>`).join('')
                : (!error && askPrompt === null ? '<p class="muted" style="margin:0;">Run your program to see output here. Use <code>say</code>, <code>print</code>, or <code>display</code>.</p>' : '')}
            </div>
          </div>

          <div class="canvas-stage" style="${rightTab === 'canvas' ? '' : 'display:none;'}">
            <canvas id="velvet-canvas" class="velvet-canvas" width="560" height="400" tabindex="0" aria-label="Velvet creative graphics canvas"></canvas>
            <div style="display:flex;justify-content:space-between;width:100%;max-width:560px;font-size:0.78rem;" class="muted">
              <span>Origin (0, 0) top-left · Click canvas to focus for keyboard events</span>
              <span>${hasEventLoop ? 'Live animation active' : 'Ready'}</span>
            </div>
            ${error ? `<div style="width:100%;max-width:560px;">${renderErrorCard(error)}</div>` : ''}
          </div>
        </section>

        ${showLens ? `<aside class="pane lens-pane" id="lens-container" aria-label="Velvet Lens visual debugger"></aside>` : ''}
      </div>
    </div>
  `;
}

export function renderErrorCard(err) {
  const detailsId = `tech_${Math.random().toString(36).slice(2, 7)}`;
  return `
    <div class="error-card" role="alert">
      <div>
        <span class="error-cat">${escapeHTML(err.category || 'Attention')} · Line ${err.line || 1}</span>
        <h3 class="error-title">${escapeHTML(err.plainEnglish || err.message)}</h3>
      </div>
      ${err.sourceLine ? `<div class="error-src">${err.line} | ${escapeHTML(err.sourceLine)}</div>` : ''}
      ${err.reason ? `<p style="margin:0;font-size:0.9rem;">${escapeHTML(err.reason)}</p>` : ''}
      ${err.suggestion ? `<pre class="code-snippet" style="margin:0;">${escapeHTML(err.suggestion)}</pre>` : ''}
      ${err.fix ? `<div><button class="btn btn-sm btn-primary" data-apply-fix>${escapeHTML(err.fix.label)}</button></div>` : ''}
      ${err.education ? `<div class="error-edu"><strong>Why this matters:</strong> ${escapeHTML(err.education)}</div>` : ''}
      ${err.technical ? `
        <details>
          <summary style="font-size:0.78rem;color:var(--text-secondary);cursor:pointer;" aria-controls="${detailsId}">Technical details</summary>
          <div id="${detailsId}" style="font-family:var(--font-mono);font-size:0.76rem;color:var(--text-secondary);margin-top:6px;">${escapeHTML(err.technical)}</div>
        </details>
      ` : ''}
    </div>
  `;
}

export function renderAcademyView(acState, settings) {
  const {
    selectedLessonId,
    exerciseCode,
    challengeCode,
    showHintIdx,
    exerciseFeedback,
    challengeFeedback,
    progress,
    activeTab = 'exercise'
  } = acState;

  let currentChapter = ACADEMY_CHAPTERS[0];
  let currentLesson = ACADEMY_CHAPTERS[0].lessons[0];
  for (const ch of ACADEMY_CHAPTERS) {
    const found = ch.lessons.find(l => l.id === selectedLessonId);
    if (found) {
      currentChapter = ch;
      currentLesson = found;
      break;
    }
  }

  const totalLessons = ACADEMY_CHAPTERS.reduce((s, c) => s + c.lessons.length, 0);
  const completedCount = progress.completedLessons.length;

  return `
    <div class="page-container">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:28px;border-bottom:1px solid var(--border-subtle);padding-bottom:18px;">
        <div>
          <span class="eyebrow">Velvet Academy · 12 Chapters</span>
          <h1 style="font-size:2.4rem;margin-bottom:4px;">Learn computational thinking.</h1>
          <p class="muted" style="margin:0;">Exercises check what your program actually does — any valid English phrasing is accepted.</p>
        </div>
        <div class="editorial-card" style="padding:12px 16px;display:flex;gap:18px;align-items:center;">
          <div>
            <div style="font-size:0.74rem;" class="muted">Lessons Completed</div>
            <strong>${completedCount} / ${totalLessons}</strong>
          </div>
          ${settings.gamificationEnabled ? `
            <div>
              <div style="font-size:0.74rem;" class="muted">Experience</div>
              <strong>${progress.xp} XP</strong>
            </div>
            <div>
              <div style="font-size:0.74rem;" class="muted">Milestones</div>
              <strong>${progress.achievements.length}</strong>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="academy-layout">
        <aside class="chapter-sidebar" aria-label="Academy curriculum">
          ${ACADEMY_CHAPTERS.map(ch => `
            <div class="chapter-group">
              <button type="button" class="chapter-btn" data-ac-chapter="${ch.chapter}" aria-expanded="${ch.chapter === currentChapter.chapter}">
                Chapter ${ch.chapter}: ${escapeHTML(ch.title)}
              </button>
              ${ch.lessons.map(l => {
                const done = progress.completedLessons.includes(l.id);
                return `
                  <button type="button" class="lesson-item ${l.id === currentLesson.id ? 'active' : ''}" data-ac-lesson="${l.id}">
                    <span>${escapeHTML(l.title)}</span>
                    <span>${done ? '✓' : ''}</span>
                  </button>
                `;
              }).join('')}
            </div>
          `).join('')}
        </aside>

        <section id="academy-lesson-panel" aria-label="Lesson content" style="display:flex;flex-direction:column;gap:20px;scroll-margin-top:76px;">
          <article class="editorial-card">
            <span class="eyebrow">Chapter ${currentChapter.chapter} · ${escapeHTML(currentChapter.title)}</span>
            <h2 style="font-size:1.95rem;margin-bottom:8px;">${escapeHTML(currentLesson.title)}</h2>
            <p style="margin:0 0 10px;">${escapeHTML(currentLesson.intro)}</p>
            <p class="muted" style="margin:0 0 14px;">${escapeHTML(currentLesson.concept)}</p>
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--rose);">Runnable Example</span>
                <div style="display:flex;gap:8px;">
                  <button class="btn btn-sm" data-ac-try-example>Open in Studio + Lens</button>
                </div>
              </div>
              <pre class="code-snippet" style="margin:0;">${escapeHTML(currentLesson.example)}</pre>
            </div>
          </article>

          <article class="editorial-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
              <div class="panel-tabs">
                <button class="tab-btn ${activeTab === 'exercise' ? 'active' : ''}" data-ac-tab="exercise">
                  Interactive Exercise ${progress.completedExercises.includes(currentLesson.id) ? '✓' : ''}
                </button>
                <button class="tab-btn ${activeTab === 'challenge' ? 'active' : ''}" data-ac-tab="challenge">
                  Practical Challenge ${progress.completedChallenges.includes(currentLesson.id) ? '✓' : ''}
                </button>
              </div>
              <button class="btn btn-sm" data-ac-inspect-lens>Inspect in Lens</button>
            </div>

            ${activeTab === 'exercise' ? `
              <p style="margin:0 0 10px;"><strong>Goal:</strong> ${escapeHTML(currentLesson.exercisePrompt)}</p>
              <textarea id="ac-code-box" class="demo-code" style="border:1px solid var(--border-subtle);border-radius:var(--radius-sm);min-height:155px;" spellcheck="false">${escapeHTML(exerciseCode)}</textarea>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                <button class="btn btn-primary" data-ac-check="exercise">Run &amp; Check Answer</button>
                <button class="btn" data-ac-hint>Hint (${Math.min(showHintIdx, currentLesson.hints.length)}/${currentLesson.hints.length})</button>
                <button class="btn btn-ghost" data-ac-reset="exercise">Reset Starter</button>
              </div>
              ${showHintIdx > 0 ? `
                <div class="editorial-card" style="margin-top:12px;padding:12px;">
                  ${currentLesson.hints.slice(0, showHintIdx).map(h => `<div style="font-size:0.86rem;">• ${escapeHTML(h)}</div>`).join('')}
                </div>
              ` : ''}
              ${exerciseFeedback ? renderAcademyFeedback(exerciseFeedback) : ''}
            ` : `
              <p style="margin:0 0 10px;"><strong>Challenge:</strong> ${escapeHTML(currentLesson.challengePrompt)}</p>
              <textarea id="ac-code-box" class="demo-code" style="border:1px solid var(--border-subtle);border-radius:var(--radius-sm);min-height:155px;" spellcheck="false">${escapeHTML(challengeCode)}</textarea>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                <button class="btn btn-primary" data-ac-check="challenge">Run &amp; Check Challenge</button>
                <button class="btn btn-ghost" data-ac-reset="challenge">Reset Starter</button>
              </div>
              ${challengeFeedback ? renderAcademyFeedback(challengeFeedback) : ''}
            `}
          </article>
        </section>
      </div>
    </div>
  `;
}

function renderAcademyFeedback(fb) {
  if (fb.error) {
    return `<div style="margin-top:12px;">${renderErrorCard(fb.error)}</div>`;
  }
  const color = fb.passed ? 'var(--success)' : 'var(--warning)';
  return `
    <div class="editorial-card" style="margin-top:12px;border-color:${color};padding:14px;">
      <strong style="color:${color};">${fb.passed ? 'Passed' : 'Keep refining'}</strong>
      <p style="margin:6px 0 8px;">${escapeHTML(fb.feedback)}</p>
      ${fb.output?.length ? `<pre class="code-snippet" style="margin:0;">${escapeHTML(fb.output.join('\n'))}</pre>` : ''}
    </div>
  `;
}

export function renderLibraryView(libState) {
  const { projects = [], search = '', category = 'All', tab = 'examples' } = libState;
  const q = search.trim().toLowerCase();
  const categories = ['All', ...new Set(OFFICIAL_EXAMPLES.map(e => e.category))];

  const filteredExamples = OFFICIAL_EXAMPLES.filter(e => {
    const matchCat = category === 'All' || e.category === category;
    const matchQ = !q || e.title.toLowerCase().includes(q) || e.description.toLowerCase().includes(q) || e.category.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const filteredProjects = projects.filter(p => !q || p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q));

  return `
    <div class="page-container">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;border-bottom:1px solid var(--border-subtle);padding-bottom:18px;">
        <div>
          <span class="eyebrow">Velvet Library</span>
          <h1 style="font-size:2.4rem;margin-bottom:4px;">Projects, Examples &amp; Templates</h1>
          <p class="muted" style="margin:0;">Projects are stored locally in your browser. Clearing browser data deletes local saves — export <code>.vlt</code> files for permanent backups.</p>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn" data-lib-import>Import .vlt</button>
          <button class="btn btn-primary" data-lib-new>New Blank Project</button>
        </div>
      </div>

      <div class="filter-bar" style="justify-content:space-between;align-items:center;">
        <div class="panel-tabs">
          <button class="tab-btn ${tab === 'my-projects' ? 'active' : ''}" data-lib-tab="my-projects">My Projects (${projects.length})</button>
          <button class="tab-btn ${tab === 'examples' ? 'active' : ''}" data-lib-tab="examples">Official Examples (${OFFICIAL_EXAMPLES.length})</button>
          <button class="tab-btn ${tab === 'templates' ? 'active' : ''}" data-lib-tab="templates">Templates (${PROJECT_TEMPLATES.length})</button>
        </div>
        <input type="search" id="lib-search" class="search-input" placeholder="Search library..." value="${escapeHTML(search)}" aria-label="Search library" />
      </div>

      ${tab === 'my-projects' ? `
        ${filteredProjects.length === 0 ? `
          <div class="editorial-card">
            <p style="margin:0 0 8px;"><strong>No local projects yet.</strong></p>
            <p class="muted" style="margin:0 0 12px;">Create a new project, import a <code>.vlt</code> file, or start from an example or template.</p>
            <button class="btn btn-primary" data-lib-new>Create First Project</button>
          </div>
        ` : `
          <div class="gallery-grid">
            ${filteredProjects.map(p => `
              <article class="editorial-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
                <div>
                  <span class="badge">${escapeHTML(p.category || 'General')}</span>
                  <h3 style="font-size:1.3rem;margin:8px 0 4px;">${escapeHTML(p.name)}</h3>
                  <div class="muted" style="font-size:0.78rem;">Modified ${new Date(p.updatedAt || Date.now()).toLocaleString()}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn btn-sm btn-primary" data-proj-open="${escapeHTML(p.id)}">Open</button>
                  <button class="btn btn-sm" data-proj-rename="${escapeHTML(p.id)}">Rename</button>
                  <button class="btn btn-sm" data-proj-dup="${escapeHTML(p.id)}">Duplicate</button>
                  <button class="btn btn-sm btn-danger" data-proj-del="${escapeHTML(p.id)}">Delete</button>
                </div>
              </article>
            `).join('')}
          </div>
        `}
      ` : ''}

      ${tab === 'examples' ? `
        <div class="filter-bar">
          ${categories.map(c => `
            <button class="btn btn-sm ${category === c ? 'btn-primary' : ''}" data-lib-cat="${escapeHTML(c)}">${escapeHTML(c)}</button>
          `).join('')}
        </div>
        <div class="gallery-grid">
          ${filteredExamples.map(ex => `
            <article class="editorial-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
              <div>
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <span class="badge">${escapeHTML(ex.category)}</span>
                  <span class="muted" style="font-size:0.76rem;">${escapeHTML(ex.difficulty)}</span>
                </div>
                <h3 style="font-size:1.3rem;margin-bottom:6px;">${escapeHTML(ex.title)}</h3>
                <p class="muted" style="font-size:0.86rem;margin:0;">${escapeHTML(ex.description)}</p>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-sm btn-primary" data-open-example="${escapeHTML(ex.id)}" data-run-now="true">Run</button>
                <button class="btn btn-sm" data-open-example="${escapeHTML(ex.id)}">Open in ${ex.mode === 'creative' ? 'Creative' : 'Studio'}</button>
              </div>
            </article>
          `).join('')}
        </div>
      ` : ''}

      ${tab === 'templates' ? `
        <div class="gallery-grid">
          ${PROJECT_TEMPLATES.map(tpl => `
            <article class="editorial-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
              <div>
                <span class="badge">${escapeHTML(tpl.category)}</span>
                <h3 style="font-size:1.3rem;margin:8px 0 6px;">${escapeHTML(tpl.title)}</h3>
                <p class="muted" style="font-size:0.86rem;margin:0;">${escapeHTML(tpl.description)}</p>
              </div>
              <div>
                <button class="btn btn-sm btn-primary" data-open-template="${escapeHTML(tpl.id)}">Use Template</button>
              </div>
            </article>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

export function renderDocsView(docState) {
  const { search = '', activeId = DOC_SECTIONS[0].id } = docState;
  const q = search.trim().toLowerCase();
  const filtered = DOC_SECTIONS.filter(
    s => !q || s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q) || s.body.some(p => p.toLowerCase().includes(q))
  );

  return `
    <div class="page-container">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;border-bottom:1px solid var(--border-subtle);padding-bottom:18px;margin-bottom:28px;">
        <div>
          <span class="eyebrow">Velvet Documentation · v0.1.0</span>
          <h1 style="font-size:2.4rem;margin-bottom:4px;">Language &amp; Ecosystem Reference</h1>
          <p class="muted" style="margin:0;">Accurate documentation of the implemented Velvet grammar, runtime, CLI, and tools.</p>
        </div>
        <input type="search" id="docs-search" class="search-input" placeholder="Search documentation..." value="${escapeHTML(search)}" aria-label="Search documentation" />
      </div>

      <div class="docs-layout">
        <nav class="docs-nav" aria-label="Documentation sections">
          ${filtered.map(s => `
            <button class="lesson-item ${s.id === activeId ? 'active' : ''}" data-doc-id="${escapeHTML(s.id)}">
              <span>${escapeHTML(s.title)}</span>
            </button>
          `).join('')}
        </nav>

        <div style="display:flex;flex-direction:column;gap:22px;">
          ${filtered.length === 0 ? '<p class="muted">No documentation sections matched your search.</p>' : ''}
          ${filtered.map(s => `
            <article id="doc-${escapeHTML(s.id)}" class="editorial-card">
              <span class="eyebrow">${escapeHTML(s.group)}</span>
              <h2 style="font-size:1.7rem;margin-bottom:8px;">${escapeHTML(s.title)}</h2>
              <p style="margin:0 0 12px;"><strong>${escapeHTML(s.summary)}</strong></p>
              ${s.body.map(p => `<p class="muted" style="margin:0 0 10px;">${escapeHTML(p)}</p>`).join('')}
              ${s.example ? `
                <div style="margin-top:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                    <span style="font-size:0.76rem;color:var(--rose);text-transform:uppercase;letter-spacing:0.08em;">Example</span>
                    <button class="btn btn-sm" data-doc-run="${escapeHTML(s.id)}">Try in Studio</button>
                  </div>
                  <pre class="code-snippet" style="margin:0;">${escapeHTML(s.example)}</pre>
                </div>
              ` : ''}
            </article>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}
