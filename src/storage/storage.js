/**
 * Browser-local persistence for Velvet.
 * Uses IndexedDB for projects and Academy progress, and localStorage for lightweight preferences.
 * Never claims cloud sync; handles quota/size limits gracefully.
 */

const DB_NAME = 'velvet_studio_db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'velvet_settings_v1';
const RECENT_KEY = 'velvet_recent_v1';
const MAX_SHARE_HASH_LENGTH = 6000;

export const DEFAULT_SETTINGS = {
  fontSize: 15,
  tabSize: 2,
  reducedMotion: false,
  gamificationEnabled: true,
  autosaveEnabled: true,
  highContrastFocus: true
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRecentIds() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function pushRecentId(id) {
  try {
    const list = loadRecentIds().filter(x => x !== id);
    list.unshift(id);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // ignore
  }
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB unavailable'));
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listProjects() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readonly');
      const req = tx.objectStore('projects').getAll();
      req.onsuccess = () => {
        const items = (req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('velvet_projects_fallback');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}

export async function saveProject(project) {
  const clean = {
    id: project.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: sanitizeName(project.name || 'Untitled Program'),
    category: sanitizeName(project.category || 'General'),
    code: typeof project.code === 'string' ? project.code : '',
    createdAt: project.createdAt || Date.now(),
    updatedAt: Date.now(),
    version: '0.1.0'
  };

  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(clean);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = await listProjects();
    const idx = list.findIndex(p => p.id === clean.id);
    if (idx >= 0) list[idx] = clean;
    else list.unshift(clean);
    localStorage.setItem('velvet_projects_fallback', JSON.stringify(list));
  }
  pushRecentId(clean.id);
  return clean;
}

export async function deleteProject(id) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = (await listProjects()).filter(p => p.id !== id);
    localStorage.setItem('velvet_projects_fallback', JSON.stringify(list));
  }
}

export async function loadAcademyProgress() {
  const defaults = {
    completedLessons: [],
    completedExercises: [],
    completedChallenges: [],
    currentChapter: 1,
    xp: 0,
    achievements: []
  };
  try {
    const db = await openDB();
    const rec = await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get('academy_progress');
      req.onsuccess = () => resolve(req.result?.value || null);
      req.onerror = () => reject(req.error);
    });
    return rec ? { ...defaults, ...rec } : defaults;
  } catch {
    try {
      const raw = localStorage.getItem('velvet_academy_fallback');
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  }
}

export async function saveAcademyProgress(progress) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put({ key: 'academy_progress', value: progress });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem('velvet_academy_fallback', JSON.stringify(progress));
  }
}

export function exportProjectAsVlt(project) {
  const header = `# velvet-project: ${JSON.stringify({
    name: sanitizeName(project.name),
    category: sanitizeName(project.category || 'General'),
    version: '0.1.0'
  })}`;
  const cleanCode = stripProjectHeader(project.code || '');
  const content = `${header}\n${cleanCode}`;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = sanitizeName(project.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'program';
  a.href = url;
  a.download = `${slug}.vlt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedVlt(filename, rawText) {
  if (typeof rawText !== 'string') {
    throw new Error('Imported file must contain plain text.');
  }
  if (rawText.length > 250000) {
    throw new Error('Imported .vlt file is too large (limit: 250 KB).');
  }
  const cleanText = rawText.replace(/\0/g, '');
  const firstNewline = cleanText.indexOf('\n');
  const firstLine = firstNewline === -1 ? cleanText : cleanText.slice(0, firstNewline);
  let name = filename.replace(/\.vlt$/i, '') || 'Imported Program';
  let category = 'Imported';
  let code = cleanText;

  if (firstLine.startsWith('# velvet-project:')) {
    try {
      const meta = JSON.parse(firstLine.slice('# velvet-project:'.length).trim());
      if (meta.name) name = sanitizeName(meta.name);
      if (meta.category) category = sanitizeName(meta.category);
      code = firstNewline === -1 ? '' : cleanText.slice(firstNewline + 1);
    } catch {
      // Keep raw code if header isn't valid JSON
    }
  }

  return { name, category, code };
}

export function stripProjectHeader(code) {
  const lines = String(code).split(/\r?\n/);
  if (lines[0]?.startsWith('# velvet-project:')) {
    return lines.slice(1).join('\n');
  }
  return code;
}

export function encodeShareLink(project, baseUrl = window.location.href.split('#')[0]) {
  const payload = JSON.stringify({
    v: 1,
    n: sanitizeName(project.name || 'Shared Program'),
    c: sanitizeName(project.category || 'Shared'),
    s: project.code || ''
  });
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (b64.length > MAX_SHARE_HASH_LENGTH) {
    return {
      ok: false,
      reason: `This program is too large for a URL link (${b64.length} characters; limit is ${MAX_SHARE_HASH_LENGTH}). Please export it as a .vlt file instead.`
    };
  }
  return {
    ok: true,
    url: `${baseUrl}#share=${b64}`
  };
}

export function decodeShareLink(hash) {
  if (!hash || !hash.startsWith('#share=')) return null;
  const token = hash.slice('#share='.length);
  if (token.length > MAX_SHARE_HASH_LENGTH + 500) {
    throw new Error('Shared link exceeds maximum allowed size.');
  }
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const json = new TextDecoder().decode(bytes);
  const data = JSON.parse(json);
  if (!data || data.v !== 1 || typeof data.s !== 'string') {
    throw new Error('Invalid shared Velvet link.');
  }
  return {
    name: sanitizeName(data.n || 'Shared Program'),
    category: sanitizeName(data.c || 'Shared'),
    code: data.s.replace(/\0/g, '').slice(0, 100000)
  };
}

function sanitizeName(str) {
  return String(str).replace(/[<>]/g, '').trim().slice(0, 80) || 'Untitled';
}
