// Canvas Flow: service worker.
//
//  - Every 15, 30 or 60 minutes (Settings → Schedule & Syllabi; chrome.alarms) checks the planner for anything due soon
//    and not yet submitted, using the signed-in Canvas session.
//  - One desktop alert at < 24 h, one urgent alert at < 2 h, never repeated
//    (cfNotified remembers what was sent).
//  - Red toolbar badge with the count due in the next 24 hours.
//  - Lets schools with their own Canvas domain turn the extension on.

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const ALARM = 'cf-deadlines';
const RED = '#EF4444';
const WELCOME_URL = 'https://maxdahal.github.io/studyroom/welcome.html';
const GOODBYE_URL = 'https://maxdahal.github.io/studyroom/goodbye.html';

const PAGE_JS = ['content/route-hook.js'];
const CONTENT_JS = [
  'content/core.js', 'content/notify.js', 'content/route-scope.js', 'content/app-shell.js',
  'content/course-nav-cleaner.js', 'content/settings-drawer.js', 'content/art.js',
  'content/course-customizer.js', 'content/backdrop.js', 'content/deadline-engine.js',
  'content/deadline-alerts.js', 'content/focus-capsule.js', 'content/reading-aids.js',
  'content/contrast-guard.js', 'content/columns.js', 'content/canvas-notices.js',
  'content/side-folds.js', 'content/widget-dashboard.js', 'content/widgets-dialog.js',
  'content/desk-lamp.js', 'content/tour.js',
];
const CONTENT_CSS = [
  'styles/tokens.css', 'styles/app-shell.css', 'styles/dashboard.css', 'styles/course-page.css', 'styles/inbox.css',
];

/* ---------- Setup ---------- */

let audioQueue = Promise.resolve();

async function setup(details) {
  await queueEndSession({ resetLamp: true });
  await scheduleAlarm();
  await chrome.action.setBadgeBackgroundColor({ color: RED });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
  await registerCustomOrigins();
  if (typeof chrome.runtime.setUninstallURL === 'function') {
    try { await chrome.runtime.setUninstallURL(GOODBYE_URL); } catch { /* ignore */ }
  }
  if (details?.reason === 'install') {
    try { await chrome.tabs.create({ url: WELCOME_URL }); } catch { /* ignore */ }
  }
}

chrome.runtime.onInstalled.addListener((details) => { void setup(details); });
chrome.runtime.onStartup.addListener(() => { void setup(); });

async function scheduleAlarm() {
  const { cfSettings } = await chrome.storage.local.get('cfSettings');
  const every = [15, 30, 60].includes(Number(cfSettings?.syncEvery)) ? Number(cfSettings.syncEvery) : 30;
  const cur = await chrome.alarms.get(ALARM);
  if (cur?.periodInMinutes === every) return;
  await chrome.alarms.create(ALARM, { periodInMinutes: every, delayInMinutes: 1 });
}

/* ---------- Deadline polling ---------- */

async function settings() {
  const { cfSettings } = await chrome.storage.local.get('cfSettings');
  return { enabled: true, notifications: true, ...(cfSettings || {}) };
}

async function setBadge(count) {
  const s = await settings();
  await chrome.action.setBadgeText({ text: s.enabled && count > 0 ? String(Math.min(count, 99)) : '' });
}

// Notification clicks only ever open pages on the Canvas site itself.
function safeUrl(path, origin) {
  try {
    const u = new URL(path || '/', origin);
    return u.origin === origin ? u.href : origin;
  } catch {
    return origin;
  }
}

async function poll() {
  const { canvasOrigin } = await chrome.storage.local.get('canvasOrigin');
  const s = await settings();
  if (!canvasOrigin || !s.enabled) { await setBadge(0); return; }

  const start = new Date(Date.now() - DAY).toISOString();
  const end = new Date(Date.now() + 2 * DAY).toISOString();
  let items;
  try {
    const res = await fetch(`${canvasOrigin}/api/v1/planner/items?start_date=${encodeURIComponent(start)}&end_date=${encodeURIComponent(end)}&per_page=100`, {
      credentials: 'include', headers: { Accept: 'application/json' },
    });
    if (!res.ok) return; // signed out or no access: try again next round
    items = JSON.parse((await res.text()).replace(/^while\(1\);/, ''));
  } catch {
    return;
  }

  const now = Date.now();
  const open = items
    .filter((it) => !it.planner_override?.marked_complete)
    .filter((it) => !(it.submissions && (it.submissions.submitted || it.submissions.excused || it.submissions.graded)))
    .map((it) => ({
      id: `${it.plannable_type}-${it.plannable_id}`,
      title: it.plannable?.title || it.plannable?.name || 'Assignment',
      course: it.context_name || '',
      due: new Date(it.plannable?.due_at || it.plannable?.todo_date || it.plannable_date).getTime(),
      url: safeUrl(it.html_url, canvasOrigin),
    }))
    .filter((it) => it.due > now - DAY && !Number.isNaN(it.due));

  const dueSoon = open.filter((it) => it.due - now < DAY);
  await setBadge(dueSoon.length);
  if (!s.notifications) return;

  const { cfNotified = {} } = await chrome.storage.local.get('cfNotified');
  for (const it of dueSoon) {
    const ms = it.due - now;
    if (ms <= 0) continue;
    const level = ms < 2 * HOUR ? '2h' : '24h';
    const sent = cfNotified[it.id]?.level;
    if (sent === level || sent === '2h') continue;
    cfNotified[it.id] = { level, due: it.due };
    const hrs = Math.max(1, Math.round(ms / HOUR));
    const nid = `cf|${it.id}|${level}`;
    await chrome.storage.local.set({ [`cfNotifUrl:${nid}`]: it.url });
    try {
      await chrome.notifications.create(nid, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('assets/icons/icon-128.png'),
        title: level === '2h' ? `Due in ${hrs <= 1 ? 'under 2 hours' : `${hrs} hours`}` : 'Due within 24 hours',
        message: it.title,
        contextMessage: it.course,
        priority: level === '2h' ? 2 : 1,
        requireInteraction: level === '2h',
        silent: level !== '2h',
      });
    } catch {
      // Ignore notification delivery errors so polling keeps running.
    }
  }
  // Forget alerts for things more than two days past due.
  for (const [id, v] of Object.entries(cfNotified)) {
    if (!v?.due || v.due < now - 2 * DAY) delete cfNotified[id];
  }
  await chrome.storage.local.set({ cfNotified });
}

chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) poll(); });

chrome.notifications.onClicked.addListener(async (nid) => {
  const key = `cfNotifUrl:${nid}`;
  const { [key]: url } = await chrome.storage.local.get(key);
  if (url) chrome.tabs.create({ url });
  chrome.notifications.clear(nid);
  chrome.storage.local.remove(key);
});
chrome.notifications.onClosed.addListener((nid) => chrome.storage.local.remove(`cfNotifUrl:${nid}`));

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.cfSettings) {
    if (changes.cfSettings.oldValue?.syncEvery !== changes.cfSettings.newValue?.syncEvery) scheduleAlarm();
    const was = changes.cfSettings.oldValue?.enabled;
    const now = changes.cfSettings.newValue?.enabled;
    if (was !== now) {
      poll();
      if (now === false) queueEndSession({ resetLamp: false });
    }
  }
});

/* ---------- Custom Canvas domains ---------- */

const SCRIPT_IDS = ['cf-custom-page', 'cf-custom'];

async function registerCustomOrigins() {
  const { customOrigins = [] } = await chrome.storage.local.get('customOrigins');
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: SCRIPT_IDS });
  if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: existing.map((x) => x.id) });
  if (!customOrigins.length) return;
  const matches = customOrigins.map((o) => `${o}/*`);
  const excludeMatches = customOrigins.map((o) => `${o}/login*`);
  await chrome.scripting.registerContentScripts([
    { id: SCRIPT_IDS[0], matches, excludeMatches, js: PAGE_JS, world: 'MAIN', runAt: 'document_start' },
    { id: SCRIPT_IDS[1], matches, excludeMatches, js: CONTENT_JS, css: CONTENT_CSS, runAt: 'document_start' },
  ]);
}

function isHttpsOrigin(s) {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && u.origin === s;
  } catch {
    return false;
  }
}

async function addOrigin(origin, tabId) {
  if (!isHttpsOrigin(origin)) throw new Error('Only https:// origins are supported.');
  if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) throw new Error('Site access was not granted.');
  const { customOrigins = [] } = await chrome.storage.local.get('customOrigins');
  if (!customOrigins.includes(origin)) {
    customOrigins.push(origin);
    await chrome.storage.local.set({ customOrigins });
  }
  await registerCustomOrigins();
  if (tabId != null) await chrome.tabs.reload(tabId);
}

/* ---------- Messages ---------- */

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // Only our own extension contexts can message us (no externally_connectable),
  // but check anyway: Canvas origins must come from the tab that is on them,
  // and adding a site is only allowed from the popup (no tab) after the user
  // granted that site in Chrome's own permission prompt.
  if (msg?.type === 'canvas-origin' && sender.tab && sender.id === chrome.runtime.id && isHttpsOrigin(msg.origin) && sender.origin === msg.origin) {
    chrome.storage.local.get('canvasOrigin').then(({ canvasOrigin }) => {
      if (canvasOrigin !== msg.origin) chrome.storage.local.set({ canvasOrigin: msg.origin }).then(poll);
    });
  } else if (msg?.type === 'badge' && Number.isFinite(msg.count)) {
    setBadge(msg.count);
  } else if (msg?.type === 'add-origin' && !sender.tab && sender.id === chrome.runtime.id) {
    addOrigin(msg.origin, msg.tabId).then(() => reply({ ok: true }), (e) => reply({ ok: false, error: String(e) }));
    return true;
  }
});

/* ---------- Ambient study sound ----------
   Played from an offscreen document so it keeps going across Canvas pages
   and tabs. Content scripts send { cf: 'audio', op } here. */

let lastChime = 0;
async function hasOffscreen() {
  if (chrome.runtime.getContexts) {
    const list = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
    return list.length > 0;
  }
  if (typeof chrome.offscreen?.hasDocument === 'function') {
    return !!(await chrome.offscreen.hasDocument());
  }
  return false;
}

async function ensureOffscreen() {
  if (await hasOffscreen()) return;
  try {
    await chrome.offscreen.createDocument({
      url: 'offscreen/audio.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Ambient study sounds kept playing while you move between Canvas pages.',
    });
  } catch (e) {
    if (!/single offscreen/i.test(String(e?.message || e))) throw e;
  }
}

async function audio(msg) {
  if (msg.op === 'chime') {
    if (Date.now() - lastChime < 5000) return; // several tabs notice the same moment
    lastChime = Date.now();
  }
  if (msg.op === 'pause') {
    if (await hasOffscreen()) {
      try { await chrome.runtime.sendMessage({ ...msg, cf: undefined, target: 'cf-offscreen' }); } catch { /* offscreen already gone */ }
    }
    await chrome.storage.local.set({ cfAudio: { playing: false } });
    return;
  }
  await ensureOffscreen();
  // A just-created offscreen page may not be listening yet: retry briefly.
  for (let i = 0; ; i++) {
    try { await chrome.runtime.sendMessage({ ...msg, cf: undefined, target: 'cf-offscreen' }); break; } catch (e) {
      if (i >= 5) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  if (msg.op === 'play') await chrome.storage.local.set({ cfAudio: { playing: true, kind: msg.kind } });
}

async function endSession({ resetLamp = false } = {}) {
  if (await hasOffscreen()) {
    try { await chrome.runtime.sendMessage({ op: 'destroy', target: 'cf-offscreen' }); } catch { /* already gone */ }
    try { await chrome.offscreen.closeDocument(); } catch { /* already closed */ }
  }
  await chrome.storage.local.set({ cfAudio: { playing: false } });
  const { cfSettings } = await chrome.storage.local.get('cfSettings');
  if (cfSettings && (cfSettings.focusPanel || cfSettings.focusMini || (resetLamp && cfSettings.lamp))) {
    const next = { ...cfSettings, focusPanel: false, focusMini: false };
    if (resetLamp) next.lamp = false;
    await chrome.storage.local.set({ cfSettings: next });
  }
}

function queueEndSession(opts) {
  audioQueue = audioQueue.then(() => endSession(opts), () => endSession(opts));
  return audioQueue;
}

async function hasCanvasTab(excludeTabId) {
  try {
    const { customOrigins = [] } = await chrome.storage.local.get('customOrigins');
    const patterns = ['*://*.instructure.com/*', ...customOrigins.filter(isHttpsOrigin).map((o) => `${o}/*`)];
    const tabs = await chrome.tabs.query({ url: patterns });
    return tabs.some((t) => t.id !== excludeTabId);
  } catch {
    return true;
  }
}

async function checkSessionAlive(excludeTabId) {
  try {
    const wins = await chrome.windows.getAll({ windowTypes: ['normal', 'popup'] });
    if (!wins.length) {
      await queueEndSession({ resetLamp: true });
      return;
    }
    if (!(await hasCanvasTab(excludeTabId))) {
      const { cfAudio } = await chrome.storage.local.get('cfAudio');
      if (cfAudio?.playing || await hasOffscreen()) {
        await queueEndSession({ resetLamp: false });
      }
    }
  } catch { /* ignore shutdown races */ }
}

if (chrome.windows?.onRemoved) {
  chrome.windows.onRemoved.addListener(() => { checkSessionAlive(); });
}
if (chrome.tabs?.onRemoved) {
  chrome.tabs.onRemoved.addListener((tabId) => { checkSessionAlive(tabId); });
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.cf !== 'audio') return undefined;
  audioQueue = audioQueue.then(() => audio(msg)).then(() => reply({ ok: true }), () => reply({ ok: false }));
  return true;
});
