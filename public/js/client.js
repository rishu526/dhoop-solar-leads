// Shared by every page: talks to the server, or to this browser's storage in demo mode.
import { applyAction, clean, createRecord, publicView, sampleRecords, storageKey } from './rules.js';

let modePromise;
export function getMode() {
  modePromise ??= fetch('/api/status').then(async (r) => {
    if (r.status === 404) return 'demo';
    const data = await r.json();
    if (!r.ok) throw new Error(data.error);
    return data.mode;
  }).catch((error) => {
    modePromise = undefined;
    throw error instanceof TypeError ? new Error('No connection. Check your internet and try again.') : error;
  });
  return modePromise;
}

export const passcode = {
  get: () => sessionStorage.getItem(storageKey + '-pass') ?? '',
  set: (value) => sessionStorage.setItem(storageKey + '-pass', value),
  clear: () => sessionStorage.removeItem(storageKey + '-pass'),
};

function readDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) return saved;
  } catch { /* storage is empty or blocked */ }
  return sampleRecords(new Date());
}
const writeDemo = (records) => {
  try { localStorage.setItem(storageKey, JSON.stringify(records)); } catch { /* the demo still works for this page */ }
};
export const resetDemo = () => localStorage.removeItem(storageKey);

function demoCall(action, payload) {
  const input = clean(action, payload);
  const records = readDemo();
  if (action === 'list') { writeDemo(records); return { records }; }
  if (action === 'create') {
    const record = createRecord(input, new Date());
    writeDemo([record, ...records]);
    return { record: publicView(record) };
  }
  const index = records.findIndex((r) => r.ref === input.ref);
  const result = applyAction(action, input, records[index] ?? null, new Date());
  if (result.code !== 200) throw new Error(result.reply.error);
  if (result.save) { records[index] = result.record; writeDemo(records); }
  return result.reply;
}

export async function call(action, payload = {}) {
  if (await getMode() === 'demo') return demoCall(action, payload);
  let response;
  try {
    response = await fetch('/api/desk', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-team-key': encodeURIComponent(passcode.get()) },
      body: JSON.stringify({ action, payload }),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong. Try again.'), { status: response.status });
  return data;
}

/** Builds an element. Text is always added as text, never as HTML. */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key === 'class') element.className = value;
    else if (key in element && key !== 'list') element[key] = value;
    else element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return element;
}

export const $ = (selector) => document.querySelector(selector);
export const when = (iso) => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
}).format(new Date(iso));

/** "in 3 hours", "20 minutes ago" */
export function relative(iso, now = Date.now()) {
  const minutes = Math.round((new Date(iso) - now) / 60000);
  const words = new Intl.RelativeTimeFormat('en-IN', { numeric: 'always' });
  if (Math.abs(minutes) < 60) return words.format(minutes, 'minute');
  if (Math.abs(minutes) < 60 * 36) return words.format(Math.round(minutes / 60), 'hour');
  return words.format(Math.round(minutes / 1440), 'day');
}

export function showDemoBar() {
  getMode().then((mode) => {
    if (mode !== 'demo') return;
    document.body.prepend(h('p', { class: 'demo-bar' }, 'Demo version. What you enter stays in this browser and nobody is contacted.'));
  }).catch(() => {});
}

export function downloadCsv(name, rows) {
  // A leading quote stops spreadsheet programs from running text as a formula.
  const safe = (v) => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""') + '"'; };
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv' });
  const link = h('a', { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Shows the passcode form when needed, then runs start(). */
export async function openDesk(start) {
  const gate = $('#gate');
  const error = $('#gate-error');
  const attempt = async () => {
    try { await start(); gate.hidden = true; $('#desk').hidden = false; return true; } catch (e) {
      gate.hidden = false;
      if (e.status === 401) { const had = passcode.get(); passcode.clear(); error.textContent = had ? e.message : ''; } else error.textContent = e.message;
      return false;
    }
  };
  $('#gate-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.target.querySelector('button');
    if (button.disabled) return;
    passcode.set($('#passcode').value);
    button.disabled = true;
    button.textContent = 'Logging in…';
    error.textContent = '';
    const slow = setTimeout(() => { button.textContent = 'Still working, up to 30 seconds…'; }, 4000);
    await attempt();
    clearTimeout(slow);
    button.disabled = false;
    button.textContent = 'Log in';
  });
  const loading = h('p', { role: 'status', style: 'padding: 32px 24px; font-size: 1.25rem' }, 'Loading. This can take up to 30 seconds.');
  $('main').prepend(loading);
  await attempt();
  loading.remove();
}
