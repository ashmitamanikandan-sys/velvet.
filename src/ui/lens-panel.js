import { translateVelvet, formatVelvetValue } from '../core/index.js';
import { escapeHTML } from './highlighter.js';

/**
 * Renders the Velvet Lens panel (Thought Mode, Memory Mode, Time-Travel Debugger, and Translations).
 */
export function renderLensPanel(container, state, callbacks) {
  const {
    trace = [],
    traceIndex = 0,
    traceTruncated = false,
    maxTraceSteps = 1500,
    isPlaying = false,
    playSpeed = 1,
    lensTab = 'inspect',
    translateLang = 'python',
    source = '',
    expandedPaths = new Set()
  } = state;

  const currentFrame = trace[traceIndex] || null;

  container.innerHTML = `
    <div class="pane-header">
      <span class="pane-title">Velvet Lens</span>
      <div class="panel-tabs" role="tablist" aria-label="Velvet Lens modes">
        <button class="tab-btn ${lensTab === 'inspect' ? 'active' : ''}" data-lens-tab="inspect" role="tab" aria-selected="${lensTab === 'inspect'}">Thought & Memory</button>
        <button class="tab-btn ${lensTab === 'translate' ? 'active' : ''}" data-lens-tab="translate" role="tab" aria-selected="${lensTab === 'translate'}">Translate</button>
      </div>
    </div>
    <div class="lens-body">
      ${lensTab === 'inspect' ? renderInspectTab() : renderTranslateTab()}
    </div>
  `;

  function renderInspectTab() {
    if (!trace.length) {
      return `
        <div class="editorial-card">
          <p style="margin:0 0 8px;"><strong>Run or Step through your program to activate Velvet Lens.</strong></p>
          <p class="muted" style="margin:0;font-size:0.88rem;">
            Lens lets you move forward and backward through every instruction to see plain-English Thoughts, live Memory changes, Output history, and Canvas state.
          </p>
        </div>
      `;
    }

    const total = trace.length;
    const stepNum = traceIndex + 1;
    const truncatedNotice = traceTruncated
      ? `<p class="muted" style="font-size:0.78rem;margin:0;">History capped at ${maxTraceSteps.toLocaleString()} steps to keep memory bounded.</p>`
      : '';

    const thoughtHtml = currentFrame
      ? `
        <div class="thought-card" aria-live="polite">
          <div style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--rose);margin-bottom:4px;">
            Thought Mode · Line ${currentFrame.line} · Step ${stepNum} of ${total}
          </div>
          <div>${escapeHTML(currentFrame.thought)}</div>
        </div>
      `
      : '';

    const scopesHtml = currentFrame
      ? renderScopes(currentFrame.scopes, expandedPaths)
      : '';

    const outputHtml = currentFrame
      ? `
        <div class="scope-block">
          <div class="scope-title">Output at Step ${stepNum} (${currentFrame.output.length} ${currentFrame.output.length === 1 ? 'line' : 'lines'})</div>
          <div style="padding:8px 10px;font-family:var(--font-mono);font-size:0.82rem;max-height:110px;overflow:auto;">
            ${currentFrame.output.length ? currentFrame.output.map(l => `<div>${escapeHTML(l)}</div>`).join('') : '<span class="muted">No output yet at this step.</span>'}
          </div>
        </div>
      `
      : '';

    return `
      <div class="lens-controls" role="group" aria-label="Time-travel debugger controls">
        <button class="btn btn-sm" data-dbg="first" title="First step" aria-label="First step" ${traceIndex <= 0 ? 'disabled' : ''}>|&lt;</button>
        <button class="btn btn-sm" data-dbg="prev" title="Previous step" aria-label="Previous step" ${traceIndex <= 0 ? 'disabled' : ''}>&lt; Prev</button>
        <button class="btn btn-sm btn-primary" data-dbg="${isPlaying ? 'pause' : 'play'}" aria-label="${isPlaying ? 'Pause' : 'Play'}">${isPlaying ? 'Pause' : 'Play'}</button>
        <button class="btn btn-sm" data-dbg="next" title="Next step" aria-label="Next step" ${traceIndex >= total - 1 ? 'disabled' : ''}>Next &gt;</button>
        <button class="btn btn-sm" data-dbg="last" title="Last step" aria-label="Last step" ${traceIndex >= total - 1 ? 'disabled' : ''}>&gt;|</button>
        <button class="btn btn-sm" data-dbg="restart" title="Restart trace">Restart</button>
        <select data-dbg-speed aria-label="Playback speed" class="btn btn-sm" style="padding:2px 6px;">
          <option value="0.5" ${playSpeed === 0.5 ? 'selected' : ''}>0.5x</option>
          <option value="1" ${playSpeed === 1 ? 'selected' : ''}>1x</option>
          <option value="2" ${playSpeed === 2 ? 'selected' : ''}>2x</option>
          <option value="4" ${playSpeed === 4 ? 'selected' : ''}>4x</option>
        </select>
      </div>
      <div class="timeline-row">
        <span style="font-size:0.78rem;" class="muted">Step ${stepNum}/${total}</span>
        <input type="range" min="0" max="${Math.max(0, total - 1)}" value="${traceIndex}" data-dbg-slider aria-label="Execution timeline" />
      </div>
      ${truncatedNotice}
      ${thoughtHtml}
      <div>
        <div style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-secondary);margin-bottom:6px;">
          Memory Mode
        </div>
        ${scopesHtml}
      </div>
      ${outputHtml}
    `;
  }

  function renderTranslateTab() {
    let translation = null;
    let parseErr = null;
    try {
      translation = translateVelvet(source, translateLang);
    } catch (err) {
      parseErr = err;
    }

    const langHeader = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div class="panel-tabs">
          <button class="tab-btn ${translateLang === 'python' ? 'active' : ''}" data-tr-lang="python">Python 3</button>
          <button class="tab-btn ${translateLang === 'javascript' ? 'active' : ''}" data-tr-lang="javascript">JavaScript</button>
        </div>
        ${translation ? `<button class="btn btn-sm" data-tr-copy>Copy ${translateLang === 'python' ? 'Python' : 'JavaScript'}</button>` : ''}
      </div>
    `;

    if (parseErr) {
      return `
        ${langHeader}
        <div class="error-card">
          <span class="error-cat">Translation Paused</span>
          <p class="error-title">${escapeHTML(parseErr.plainEnglish || parseErr.message)}</p>
          <p class="muted" style="margin:0;font-size:0.85rem;">Fix the syntax on line ${parseErr.line || 1} so Velvet can translate the AST.</p>
        </div>
      `;
    }

    const notesHtml = translation.unsupportedFeatures.length
      ? `
        <div class="editorial-card" style="border-color:var(--warning);padding:12px 14px;">
          <strong style="color:var(--warning);font-size:0.84rem;">Translation Notes (Partial Coverage)</strong>
          <ul style="margin:6px 0 0 18px;padding:0;font-size:0.82rem;color:var(--text-secondary);">
            ${translation.unsupportedFeatures.map(f => `<li>${escapeHTML(f)}</li>`).join('')}
          </ul>
        </div>
      `
      : `<p class="muted" style="margin:0;font-size:0.8rem;">All statements in this program translated directly from the Velvet AST.</p>`;

    return `
      ${langHeader}
      ${notesHtml}
      <pre class="code-snippet" style="margin:0;max-height:420px;overflow:auto;">${escapeHTML(translation.code)}</pre>
    `;
  }

  // Bind events
  container.querySelectorAll('[data-lens-tab]').forEach(btn => {
    btn.addEventListener('click', () => callbacks.onTabChange(btn.dataset.lensTab));
  });
  container.querySelectorAll('[data-dbg]').forEach(btn => {
    btn.addEventListener('click', () => callbacks.onDebugAction(btn.dataset.dbg));
  });
  const slider = container.querySelector('[data-dbg-slider]');
  if (slider) {
    slider.addEventListener('input', () => callbacks.onSeek(Number(slider.value)));
  }
  const speedSel = container.querySelector('[data-dbg-speed]');
  if (speedSel) {
    speedSel.addEventListener('change', () => callbacks.onSpeedChange(Number(speedSel.value)));
  }
  container.querySelectorAll('[data-expand-var]').forEach(btn => {
    btn.addEventListener('click', () => callbacks.onToggleExpand(btn.dataset.expandVar));
  });
  container.querySelectorAll('[data-tr-lang]').forEach(btn => {
    btn.addEventListener('click', () => callbacks.onTranslateLang(btn.dataset.trLang));
  });
  const copyBtn = container.querySelector('[data-tr-copy]');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      try {
        const res = translateVelvet(source, translateLang);
        navigator.clipboard?.writeText(res.code);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = `Copy ${translateLang === 'python' ? 'Python' : 'JavaScript'}`; }, 1400);
      } catch {
        // ignore
      }
    });
  }
}

function renderScopes(scopes, expandedPaths) {
  if (!scopes || scopes.length === 0) {
    return '<p class="muted" style="font-size:0.84rem;">No variables created yet.</p>';
  }
  return scopes.map(sc => {
    const rows = sc.entries.length === 0
      ? `<tr><td colspan="4" class="muted">No local variables yet.</td></tr>`
      : sc.entries.map(entry => {
          const rowClass = entry.status === 'new' ? 'mem-row-new' : entry.status === 'changed' ? 'mem-row-changed' : '';
          const badge = entry.status === 'new'
            ? '<span class="badge badge-new">new</span>'
            : entry.status === 'changed'
            ? '<span class="badge badge-changed">changed</span>'
            : '';
          const prevNote = entry.status === 'changed' && entry.previousValue !== null
            ? `<div class="muted" style="font-size:0.74rem;">was ${escapeHTML(entry.previousValue)}</div>`
            : '';
          const pathKey = `${sc.scopeName}::${entry.name}`;
          const isList = Array.isArray(entry.value);
          const isExpanded = expandedPaths.has(pathKey);
          const listDetail = isList && isExpanded
            ? `<div style="margin-top:4px;font-family:var(--font-mono);font-size:0.76rem;color:var(--text-secondary);">
                ${entry.value.length === 0 ? '(empty list)' : entry.value.map((v, i) => `<div>[${i + 1}] ${escapeHTML(formatVelvetValue(v, 1))}</div>`).join('')}
               </div>`
            : '';
          const expandBtn = isList
            ? `<button class="btn btn-ghost btn-sm" style="min-height:22px;padding:1px 6px;font-size:0.72rem;" data-expand-var="${escapeHTML(pathKey)}">${isExpanded ? 'Hide items' : `View ${entry.value.length} items`}</button>`
            : '';

          return `
            <tr class="${rowClass}">
              <td><strong>${escapeHTML(entry.name)}</strong> ${badge}</td>
              <td class="muted">${escapeHTML(entry.type)}</td>
              <td style="font-family:var(--font-mono);">${escapeHTML(entry.formatted)}${prevNote}${expandBtn}${listDetail}</td>
            </tr>
          `;
        }).join('');

    return `
      <div class="scope-block">
        <div class="scope-title">${escapeHTML(sc.scopeName)} Scope</div>
        <table class="mem-table">
          <thead><tr><th>Name</th><th>Kind</th><th>Value</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }).join('');
}
