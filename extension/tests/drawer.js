// Screenshots of the StudyRoom settings drawer on a minimal Canvas-like page.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/shots';
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const PAGE = `<!doctype html><html><head><title>Dashboard</title></head><body class="ic-app">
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
  const theme = process.argv[2] || 'dark';
  await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1500);
  if (theme === 'light') { await sw.evaluate(async () => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, theme: 'light' } }); }); await p.reload(); await p.waitForTimeout(1500); }
  await p.evaluate(() => window.dispatchEvent(new Event('cf-test')));
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('.settings-btn').click());
  await p.waitForTimeout(800);
  for (const sect of ['Appearance', 'Covers', 'Dashboard', 'Classes', 'Schedule', 'Focus']) {
    await S(`[...r.querySelectorAll('.side__btn')].find(b=>b.textContent.includes('${sect}')).click()`); await p.waitForTimeout(350);
    const h = await S("return r.querySelector('.body').scrollHeight");
    for (let y = 0, i = 0; y < h && i < 4; y += 760, i++) {
      await S(`r.querySelector('.body').scrollTop = ${y}`); await p.waitForTimeout(150);
      await p.screenshot({ path: `${OUT}/${theme}-${sect.toLowerCase()}-${i}.png`, });
    }
  }
  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
})();
