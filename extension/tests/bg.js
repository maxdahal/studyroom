// Background, crunch chip, sound picker on a minimal Canvas-like page.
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


  const set = (o) => sw.evaluate(async (o) => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, ...o } }); }, o);
  await set({ backdrop: 'grad:aurora', focusCourse: '2', focusPanel: true });
  await p.reload(); await p.waitForTimeout(2000);
  console.log('bg', await p.evaluate(() => ({ cls: document.body.classList.contains('cf-has-backdrop'), css: (document.getElementById('cf-backdrop-style')?.textContent || '').slice(0, 60) })));
  console.log('crunch', await p.evaluate(() => document.getElementById('cf-view-switch')?.shadowRoot?.querySelector('.crunch')?.textContent));
  await p.screenshot({ path: `${OUT}/bg-aurora.png` });
  // sound menu in the left-menu panel
  const R = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-tools').shadowRoot), f);
  console.log('pop geom', await p.evaluate(() => { const h = document.getElementById('cf-tools'); const c = h.shadowRoot.querySelector('.tools-pop'); return { host: h.getAttribute('style'), disp: getComputedStyle(h).display, vis: getComputedStyle(h).visibility, rect: JSON.stringify(c?.getBoundingClientRect()), links: h.shadowRoot.querySelectorAll('link').length }; }));
  await p.screenshot({ path: `${OUT}/rail-foot.png`, clip: { x: 0, y: 640, width: 300, height: 300 } });
  console.log('pop open', await p.evaluate(() => document.getElementById('cf-tools').classList.contains('is-open')));
  await p.screenshot({ path: `${OUT}/tools-pop.png`, clip: { x: 460, y: 120, width: 520, height: 660 } });
  await R(`r.querySelector('.snd__pick').click()`); await p.waitForFunction(() => (document.getElementById('cf-tools')?.shadowRoot?.querySelectorAll('.snd__item').length || 0) > 1, null, { timeout: 10000 });
  console.log('menu items', await R(`return r.querySelectorAll('.snd__item').length`));
  await p.screenshot({ path: `${OUT}/sound-menu.png`, clip: { x: 460, y: 120, width: 520, height: 660 } });
  await R(`[...r.querySelectorAll('.snd__item')].find(b=>b.textContent.includes('Ocean')).click()`); await p.waitForTimeout(500);
  console.log('picked', await sw.evaluate(async () => (await chrome.storage.local.get('cfSettings')).cfSettings.audio), await R(`return r.querySelector('.snd__pick').getAttribute('aria-label')`));
  // Play and pause audio
  await R(`r.querySelector('.snd__play').click()`); await p.waitForTimeout(500);
  console.log('after play', await R(`return r.querySelector('.snd__play').getAttribute('aria-pressed') + ' / ' + r.querySelector('.fpanel__state').textContent`));
  await R(`r.querySelector('.snd__play').click()`); await p.waitForTimeout(400);
  console.log('after pause', await R(`return r.querySelector('.snd__play').getAttribute('aria-pressed') + ' / ' + r.querySelector('.fpanel__state').textContent`));
  // No sound
  await R(`r.querySelector('.snd__pick').click()`); await p.waitForFunction(() => (document.getElementById('cf-tools')?.shadowRoot?.querySelectorAll('.snd__item').length || 0) > 1, null, { timeout: 10000 });
  await R(`r.querySelector('.snd__item--none').click()`); await p.waitForTimeout(400);
  console.log('no sound', await R(`return r.querySelector('.snd__pick').getAttribute('aria-label')`));
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('[data-study-btn]').click()); await p.waitForTimeout(300);
  console.log('closed by tools button', await sw.evaluate(async () => (await chrome.storage.local.get('cfSettings')).cfSettings.focusPanel));
  await p.screenshot({ path: `${OUT}/dock-closed.png` });
  // crunch off
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.crunch__off').click()); await p.waitForTimeout(500);
  console.log('crunch after', await sw.evaluate(async () => (await chrome.storage.local.get('cfSettings')).cfSettings.focusCourse), await p.evaluate(() => !!document.getElementById('cf-view-switch')?.shadowRoot?.querySelector('.crunch')));
  // Unified shadcn accent check (Modern + Solid) & clean neutral surfaces.
  await set({ backdrop: 'photo:1015', accent: 'emerald', accentStyle: 'solid', lamp: true, focusPanel: true }); await p.reload(); await p.waitForTimeout(2000);
  const accentMatch = await p.evaluate(() => {
    const noBg = !document.body.classList.contains('cf-has-backdrop') && !document.getElementById('cf-backdrop-style');
    const topBar = document.getElementById('cf-top-bar').shadowRoot;
    const tools = document.getElementById('cf-tools').shadowRoot;
    const tb = document.getElementById('cf-view-switch').shadowRoot;
    const onoff = getComputedStyle(tools.querySelector('.flight .onoff[aria-checked="true"]')).backgroundColor;
    const navActive = getComputedStyle(topBar.querySelector('.row.is-active')).backgroundColor;
    const pick = navActive; // light/dark is one icon button now; nav + switch carry the accent
    const filterBtn = getComputedStyle(tb.querySelector('.dd[data-k="filter"] .tb__btn')).backgroundColor;
    return [noBg, pick === onoff && onoff === navActive && filterBtn !== navActive, document.body.classList.contains('cf-accent-solid'), pick].join('|');
  });
  console.log('accent unified', accentMatch);
  console.log('brand icon', await p.evaluate(() => { const i = document.getElementById('cf-top-bar').shadowRoot.querySelector('.ws__icon'); return !!i && i.complete && i.naturalWidth; }));
  await p.screenshot({ path: `${OUT}/brand.png`, clip: { x: 0, y: 0, width: 420, height: 90 } });
  await set({ focusPanel: false, lamp: false }); await p.reload(); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}/solid-accent.png` });
  await set({ accent: 'mono', accentStyle: 'modern', lamp: false, focusPanel: false }); await p.reload(); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}/bg-photo.png` });
  // Settings' Info button opens the standalone About/Legal dialog (feedback link, no coffee link).
  await p.evaluate(() => (async () => { document.getElementById('cf-top-bar').shadowRoot.querySelector('.settings-btn').click(); await new Promise((r) => setTimeout(r, 400)); document.getElementById('cf-settings').shadowRoot.querySelector('.side__info').click(); })());
  await p.waitForTimeout(400);
  console.log('about dialog', await p.evaluate(() => {
    const d = document.getElementById('cf-about')?.shadowRoot?.querySelector('.about-dlg');
    const fb = d?.querySelector('a.about-feedback');
    const txt = d?.textContent || '';
    return [!!d?.open, !!fb, !/coffee/i.test(txt), /Instructure/i.test(txt), /as is/i.test(txt)].join('|');
  }));
  await p.screenshot({ path: `${OUT}/about-dialog.png`, clip: { x: 420, y: 120, width: 600, height: 640 } });
  await p.evaluate(() => document.getElementById('cf-about')?.shadowRoot?.querySelector('.close')?.click());
  await p.waitForTimeout(200);
  await set({ theme: 'light' }); await p.reload(); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}/bg-photo-light.png` });
  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
})();
