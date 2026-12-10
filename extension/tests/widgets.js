// Widgets dialog: Flow's dialog adds and removes Canvas widgets by pressing
// Canvas's own Customize / remove / Add widget / Save buttons (mocked here
// after Canvas's real markup), and toggles Flow's own panel boxes.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const BASE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '');
// A tiny stand-in for Canvas's widget dashboard, using its data-testids.
const MOCK = `<script>
window.W = { cols: [['course_work_combined','course_grades'], ['announcements','people']], editing: false, saved: 0 };
const slug = (id) => id.replace(/_/g,'-') + '-widget';
const CAT = ['course_work_combined','course_grades','announcements','people','todo_list','recent_grades','progress_overview','inbox'];
function draw() {
  const d = document.getElementById('dashboard'); if (!d) return;
  const acts = W.editing
    ? '<button data-testid="cancel-customize-button" onclick="W.editing=false;W.cols=W.snap;draw()">Cancel</button><button data-testid="save-customize-button" onclick="W.editing=false;W.saved++;draw()">Save changes</button>'
    : '<button data-testid="switch-to-old-dashboard-button" onclick="W.back=(W.back||0)+1">Switch to old dashboard view</button><button data-testid="customize-dashboard-button" onclick="W.snap=JSON.parse(JSON.stringify(W.cols));W.editing=true;draw()">Customize dashboard</button>';
  const col = (ids, c) => '<div data-testid="widget-column-' + (c+1) + '" style="flex:1">' + ids.map((id, i) => (W.editing ? '<button data-testid="add-widget-placeholder-' + (c+1) + '-' + (i+1) + '" onclick="openAdd(' + c + ')">Add widget</button>' : '') +
    '<div data-testid="widget-container-' + slug(id) + '"><section data-testid="widget-' + slug(id) + '" style="padding:24px;background:#121214;border-radius:8px"><h2>' + id + '</h2>' + (W.editing ? '<button data-testid="' + slug(id) + '-remove-button" onclick="W.cols[' + c + '].splice(W.cols[' + c + '].indexOf(\\'' + id + '\\'),1);draw()">Remove</button>' : '') + '</section></div>').join('') +
    (W.editing ? '<button data-testid="add-widget-placeholder-' + (c+1) + '-' + (ids.length+1) + '" onclick="openAdd(' + c + ')">Add widget</button>' : '') + '</div>';
  d.innerHTML = '<h1 data-testid="dashboard-heading">Hello, Test!</h1><span id="acts">' + acts + '</span><div data-testid="dashboard-tabs"></div><div data-testid="widget-columns" style="display:flex;gap:24px">' + W.cols.map(col).join('') + '</div>';
}
function openAdd(c) {
  const all = W.cols.flat();
  const m = document.createElement('div'); m.setAttribute('role','dialog'); m.dataset.testid = 'add-widget-modal';
  m.innerHTML = '<button data-testid="close-button" onclick="this.parentElement.remove()">Close</button>' + CAT.map((id) => '<div data-testid="widget-card-' + id + '"><b>' + id + '</b><button data-testid="add-widget-button" ' + (all.includes(id) ? 'disabled' : '') + ' onclick="W.cols[' + c + '].push(\\'' + id + '\\');this.closest(\\'[role=dialog]\\').remove();draw()">' + (all.includes(id) ? 'Added' : 'Add') + '</button></div>').join('');
  document.body.append(m);
}
addEventListener('DOMContentLoaded', () => { document.getElementById('right-side-wrapper').style.display = 'none'; draw(); });
</script>`;
const PAGE = BASE.replace('</head>', MOCK + '</head>');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof9', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof9', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 940 }, deviceScaleFactor: 1.5, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1800);
  const bar = () => p.evaluate(() => [...document.getElementById('cf-top-bar').shadowRoot.querySelectorAll('.top__actions .pill-btn')].map((b) => b.textContent.trim()));
  console.log('bar', JSON.stringify(await bar()), 'class', await p.evaluate(() => document.body.classList.contains('cf-widget-dash')));
  console.log('widget card', await p.evaluate(() => { const s = getComputedStyle(document.querySelector('section[data-testid^="widget-"]')); return s.borderRadius + ' ' + s.borderTopStyle; }));
  console.log('banner', await p.evaluate(() => { const r = document.getElementById('cf-newdash')?.shadowRoot; return r ? r.querySelector('.alert__title').textContent + ' | ' + [...r.querySelectorAll('button')].map(b => b.textContent.trim()).join(',') : 'none'; }));
  await p.screenshot({ path: __dirname + '/shots/newdash-banner.png', clip: { x: 200, y: 0, width: 1240, height: 320 } });
  await p.evaluate(() => document.getElementById('cf-newdash').shadowRoot.querySelector('.abtn--primary').click());
  console.log('back pressed', await p.evaluate(() => W.back));
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('[data-widgets-btn]').click()); await p.waitForTimeout(500);
  const D = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-widgets').shadowRoot), f);
  console.log('dialog', await D(`return [r.querySelector('dialog').open, r.querySelectorAll('.wd__group').length, [...r.querySelectorAll('.wd__group')[0].querySelectorAll('.onoff')].map(s => s.getAttribute('aria-checked')).join('')]`));
  await p.screenshot({ path: __dirname + '/shots/widgets-dialog.png' });
  // Remove People, add To-do list and Inbox
  await D(`const t = [...r.querySelectorAll('.wd__item')]; const sw = (name) => t.find(li => li.querySelector('.wd__title').textContent === name).querySelector('.onoff').click(); sw('People'); sw('To-do list'); sw('Inbox');`);
  console.log('status', await D(`return r.querySelector('.wd__status').textContent`));
  await D(`r.querySelector('.wd__foot .btn--primary').click()`);
  await p.waitForFunction(() => window.W.saved === 1, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(600);
  console.log('canvas after save', JSON.stringify(await p.evaluate(() => [W.cols, W.saved, W.editing])));
  // Flow panel: turn Calendar off
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('[data-widgets-btn]').click()); await p.waitForTimeout(400);
  console.log('reopened shows saved', await D(`return [...r.querySelectorAll('.wd__group')[0].querySelectorAll('.onoff')].map(s => s.getAttribute('aria-checked')).join('')`));
  await D(`[...r.querySelectorAll('.wd__item')].find(li => li.querySelector('.wd__title').textContent === 'Calendar').querySelector('.onoff').click()`); await p.waitForTimeout(300);
  console.log('panelWidgets', JSON.stringify(await sw.evaluate(async () => (await chrome.storage.local.get('cfSettings')).cfSettings.panelWidgets)));
  // Other pages: the banner follows, and its button goes back via the dashboard.
  await p.goto('https://test.instructure.com/courses/1'); await p.waitForTimeout(1800);
  console.log('course banner', await p.evaluate(() => document.getElementById('cf-newdash')?.shadowRoot?.querySelector('.alert__title')?.textContent || 'none'));
  await p.evaluate(() => document.getElementById('cf-newdash').shadowRoot.querySelector('.abtn--primary').click());
  await p.waitForURL('https://test.instructure.com/'); await p.waitForFunction(() => window.W && W.back === 1, null, { timeout: 8000 }).catch(() => {});
  console.log('went back', await p.evaluate(() => [location.pathname, window.W?.back]).then(JSON.stringify));
  console.log('errors', errs.length, errs);
  await ctx.close();
})();
