const { chromium } = require('playwright');
const path = require('path');
// Course menu: the active item uses the accent like the top bar, in light,
// dark, Modern and Solid (dark mode once outranked the accent).
const EXT = process.env.CF_EXT || path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'shots');
const PAGE = `<!doctype html><html><head><title>Course</title></head><body class="ic-app context-course_1">
<div id="application" class="ic-app"><header class="ic-app-header"><ul id="menu"><li><a id="global_nav_dashboard_link" href="/"><span class="menu-item__text">Dashboard</span></a></li><li class="ic-app-header__menu-list-item--active"><a id="global_nav_courses_link" href="/courses"><span class="menu-item__text">Courses</span></a></li></ul></header>
<div id="wrapper" class="ic-Layout-wrapper"><div class="ic-app-nav-toggle-and-crumbs"><nav id="breadcrumbs"><ul><li><a href="/courses/1"><span class="ellipsible">INLS 523</span></a></li><li><span class="ellipsible">Assignments</span></li></ul></nav></div>
<div id="main" class="ic-Layout-columns"><div class="ic-app-main-content"><div id="left-side" class="ic-app-course-menu"><nav role="navigation" aria-label="Courses Navigation Menu"><ul id="section-tabs">
<li class="section"><a href="/courses/1" class="home">Home</a></li>
<li class="section"><a href="/courses/1/announcements" class="announcements">Announcements</a></li>
<li class="section"><a href="/courses/1/assignments" class="assignments active" aria-current="page">Assignments</a></li>
<li class="section"><a href="/courses/1/modules" class="modules">Modules</a></li>
<li class="section"><a href="/courses/1/grades" class="grades">Grades</a></li>
</ul></nav></div><div id="not_right_side" class="ic-app-main-content"><div id="content-wrapper"><div id="content"><h1>Assignments</h1><p>Some text and <a href="#">a link</a>.</p></div></div></div></div></div></div></div></body></html>`;
(async () => {
  const prof = path.join(__dirname, 'prof-coursenav'); require('fs').rmSync(prof, { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(prof, { channel: 'chromium', headless: true, viewport: { width: 1280, height: 700 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const set = (patch) => sw.evaluate(async (patch) => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, tourDone: true, ...patch } }); }, patch);
  const p = await ctx.newPage();
  const res = [];
  for (const [n, patch] of [['dark-modern', { theme: 'dark', accentStyle: 'modern', accent: 'blue' }], ['dark-solid', { theme: 'dark', accentStyle: 'solid', accent: 'blue' }], ['light-modern', { theme: 'light', accentStyle: 'modern', accent: 'blue' }], ['dark-emerald', { theme: 'dark', accentStyle: 'modern', accent: 'emerald' }]]) {
    await set(patch); await p.goto('https://test.instructure.com/courses/1/assignments'); await p.waitForTimeout(2200);
    res.push(await p.evaluate(() => {
      const a = getComputedStyle(document.querySelector('#section-tabs a.active')).backgroundColor;
      const top = getComputedStyle(document.getElementById('cf-top-bar').shadowRoot.querySelector('.row.is-active')).backgroundColor;
      return a === top && a !== 'rgba(0, 0, 0, 0)';
    }));
    await p.screenshot({ path: path.join(OUT, `coursenav-${n}.png`), clip: { x: 0, y: 0, width: 640, height: 420 } });
  }
  console.log('course nav accent', res.join('|'));
  await ctx.close();
  require('fs').rmSync(prof, { recursive: true, force: true });
})();
