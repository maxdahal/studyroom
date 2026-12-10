// Deadline banner preview + horizontal top bar & clean full-width course shell.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/shots';
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const PAGE = `<!doctype html><html><head><title>Dashboard</title><style>body{margin:0}</style></head><body class="ic-app">
<a id="skip_navigation_link" href="#content">Skip</a>
<div id="application" class="ic-app">
<header class="ic-app-header"><ul id="menu">
<li class="ic-app-header__menu-list-item ic-app-header__menu-list-item--active"><a id="global_nav_dashboard_link" href="/"><span class="menu-item__text">Dashboard</span></a></li>
<li><a id="global_nav_courses_link" href="/courses"><span class="menu-item__text">Courses</span></a></li>
<li><a id="global_nav_calendar_link" href="/calendar"><span class="menu-item__text">Calendar</span></a></li>
<li><a id="global_nav_help_link" href="#"><span class="menu-item__text">Help</span></a></li>
<li><a id="global_nav_profile_link" href="#"><span class="menu-item__text">Account</span></a></li>
</ul></header>
<div id="wrapper" class="ic-Layout-wrapper"><div id="main" class="ic-Layout-columns"><div id="not_right_side"><div id="content-wrapper"><div id="content"><div id="dashboard"><div class="ic-Dashboard-header__layout"><h1>Dashboard</h1></div></div></div></div></div></div></div>
</div></body></html>`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(__dirname + '/prof', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 940 }, deviceScaleFactor: 1.5,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const API = { '/api/v1/courses': [{ id: 2, name: 'INLS613.001.FA26', course_code: 'INLS613.001.FA26' }, { id: 4, name: 'INLS778.001.FA26', course_code: 'INLS778.001.FA26' }],
    '/api/v1/users/self': { id: 9, name: 'Test Student' }, '/api/v1/users/self/favorites/courses': [{ id: 2 }, { id: 4 }] };
  await ctx.route('https://test.instructure.com/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/api/')) return r.fulfill({ contentType: 'application/json', body: 'while(1);' + JSON.stringify(API[u.pathname] ?? []) });
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const S = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-settings').shadowRoot), f);
  await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1800);
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('.ws').click()); await p.waitForTimeout(700);
  await S("[...r.querySelectorAll('.side__btn')].find(b=>b.textContent.includes('Schedule')).click()"); await p.waitForTimeout(300);
  await S("[...r.querySelectorAll('.btn')].find(b=>b.textContent.trim()==='Show me').click()"); await p.waitForTimeout(900);
  await p.screenshot({ path: OUT + '/banner-dash.png', clip: { x: 0, y: 0, width: 1440, height: 480 } });
  // Course page: no left #cf-rail, full-width #wrapper, horizontal nav + slim context sub-bar
  await p.goto('https://test.instructure.com/courses/4'); await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + '/course-hnav.png', clip: { x: 0, y: 0, width: 1440, height: 240 } });
  const courseShell = await p.evaluate(() => {
    const noRail = !document.getElementById('cf-rail');
    const fullW = Math.round(document.getElementById('wrapper').getBoundingClientRect().left) === 0;
    const r = document.getElementById('cf-top-bar')?.shadowRoot;
    const hasHnav = (r?.querySelectorAll('.hnav .row').length || 0) >= 4;
    const hasSub = !!r?.querySelector('.top__sub .crumbs');
    return [noRail, fullW, hasHnav, hasSub].join('|');
  });
  console.log('course shell', courseShell);
  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
})();
