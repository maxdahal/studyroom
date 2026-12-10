// Pin toggle, snackbar, and sticky columns on a minimal Canvas-like page.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/shots';
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const PAGE = `<!doctype html><html><head><title>Dashboard</title><style>body{margin:0}#not_right_side{display:flex}#content-wrapper{flex:1}#right-side-wrapper{width:320px}</style></head><body class="ic-app">
<a id="skip_navigation_link" href="#content">Skip</a>
<div id="application" class="ic-app">
<header class="ic-app-header"><ul id="menu">
<li class="ic-app-header__menu-list-item ic-app-header__menu-list-item--active"><a id="global_nav_dashboard_link" href="/"><span class="menu-item__text">Dashboard</span></a></li>
<li><a id="global_nav_courses_link" href="/courses"><span class="menu-item__text">Courses</span></a></li>
<li><a id="global_nav_calendar_link" href="/calendar"><span class="menu-item__text">Calendar</span></a></li>
<li><a id="global_nav_help_link" href="#"><span class="menu-item__text">Help</span></a></li>
<li><a id="global_nav_profile_link" href="#"><span class="menu-item__text">Account</span></a></li>
</ul></header>
<div id="wrapper" class="ic-Layout-wrapper"><div id="main" class="ic-Layout-columns"><div id="not_right_side"><div id="content-wrapper"><div id="content"><div id="dashboard"><div class="ic-Dashboard-header__layout"><h1>Dashboard</h1></div><div style="height:500px">cards</div></div></div></div><div id="right-side-wrapper"><aside id="right-side"><div style="height:2200px;background:linear-gradient(#333,#777)">TODO</div><p id="rs-end">END</p></aside></div></div></div></div>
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

  // Columns
  await p.waitForTimeout(600);
  const before = await p.evaluate(() => ({ cls: document.body.classList.contains('cf-stick-cols'), mid: getComputedStyle(document.getElementById('content-wrapper')).getPropertyValue('--cf-stick-top'), right: getComputedStyle(document.getElementById('right-side-wrapper')).getPropertyValue('--cf-stick-top') }));
  console.log('columns', before, await p.evaluate(() => { const o=[]; let n=document.getElementById('content-wrapper'); while(n){ const c=getComputedStyle(n); o.push((n.id||n.tagName)+':'+c.overflowX+'/'+c.overflowY+':'+c.position+':'+c.display+':'+c.alignSelf); n=n.parentElement;} return o; }));
  // Dashboard: Important details is a drawer; open it and scroll inside it.
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('[aria-controls="right-side-wrapper"]').click()); await p.waitForTimeout(400);
  await p.mouse.move(p.viewportSize().width - 60, 500); await p.mouse.wheel(0, 3000); await p.waitForTimeout(400);
  console.log('after wheel over middle', await p.evaluate(() => ({ y: Math.round(scrollY), midTop: Math.round(document.getElementById('content-wrapper').getBoundingClientRect().top), endVisible: document.getElementById('rs-end').getBoundingClientRect().bottom <= innerHeight + 1 })));
  await p.screenshot({ path: `${OUT}/cols-scrolled.png` });
  await p.evaluate(() => scrollTo(0, 0));
  // Drawer: pin a course in Classes, then undo via snackbar
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('.settings-btn').click());
  await p.waitForTimeout(800);
  await S(`[...r.querySelectorAll('.side__btn')].find(b=>b.textContent.includes('Classes')).click()`); await p.waitForTimeout(300);
  await S(`r.querySelector('.klass__pin').scrollIntoView({block:'center'})`); await p.waitForTimeout(200);
  await S(`r.querySelector('.klass__pin').click()`); await p.waitForTimeout(500);
  const snack = () => p.evaluate(() => { const b = document.getElementById('cf-notify')?.shadowRoot?.querySelector('.snack'); return b && { open: b.matches(':popover-open'), text: b.textContent }; });
  console.log('pin', await S(`return [...r.querySelectorAll('.klass__pin')].map(b=>b.getAttribute('aria-pressed'))`), await snack());
  await p.screenshot({ path: `${OUT}/pin-snack.png` });
  console.log('snack centred', await p.evaluate(() => { const r = document.getElementById('cf-notify').shadowRoot.querySelector('.snack').getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2; }));
  await p.evaluate(() => document.getElementById('cf-notify').shadowRoot.querySelector('.snack__btn').click()); await p.waitForTimeout(400);
  console.log('undo', await S(`return [...r.querySelectorAll('.klass__pin')].map(b=>b.getAttribute('aria-pressed'))`), await snack());
  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
})();
