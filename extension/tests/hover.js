// Horizontal nav More overflow (>7 school links) + Editorial Dashboard
// (oversized search, floating Your today inline accordion, Gallery / Staggered / Split layouts).
const { chromium } = require('playwright');
const fs = require('fs');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const PAGE = `<!doctype html><html><head><title>Dashboard</title><style>body{margin:0}#not_right_side{display:flex}#content-wrapper{flex:1}#right-side-wrapper{width:288px}.ic-DashboardCard{width:262px;margin:36px 0 0 36px}.ic-DashboardCard__header{position:relative}.ic-DashboardCard__header-button{position:absolute;top:12px;right:12px}</style></head><body class="ic-app">
<a id="skip_navigation_link" href="#content">Skip</a>
<div id="application" class="ic-app">
<header class="ic-app-header"><ul id="menu">
<li class="ic-app-header__menu-list-item ic-app-header__menu-list-item--active"><a id="global_nav_dashboard_link" href="/"><span class="menu-item__text">Dashboard</span></a></li>
<li><a id="global_nav_courses_link" href="/courses"><span class="menu-item__text">Courses</span></a></li>
<li><a id="global_nav_groups_link" href="#"><span class="menu-item__text">Groups</span></a></li>
<li><a id="global_nav_calendar_link" href="/calendar"><span class="menu-item__text">Calendar</span></a></li>
<li><a id="global_nav_conversations_link" href="/conversations"><span class="menu-item__text">Inbox</span><span class="menu-item__badge">3</span></a></li>
<li><a id="global_nav_history_link" href="#"><span class="menu-item__text">History</span></a></li>
<li><a id="custom_studio_link" href="/studio"><span class="menu-item__text">Studio</span></a></li>
<li><a id="custom_library_link" href="/library"><span class="menu-item__text">Library</span></a></li>
<li><a id="global_nav_help_link" href="#"><span class="menu-item__text">Help</span></a></li>
<li><a id="global_nav_profile_link" href="#"><span class="menu-item__text">Account</span></a></li>
</ul></header>
<div id="wrapper" class="ic-Layout-wrapper"><div id="main" class="ic-Layout-columns"><div id="not_right_side"><div id="content-wrapper"><div id="content"><div id="dashboard">
<div class="ic-Dashboard-header__layout"><h1 class="ic-Dashboard-header__title">Dashboard</h1></div>
<div class="ic-DashboardCard__box"><div class="ic-DashboardCard__box__container">
  <div class="ic-DashboardCard"><div class="ic-DashboardCard__header"><div class="ic-DashboardCard__header_image"><div class="ic-DashboardCard__header_hero" style="background:#c25414"></div></div><button class="ic-DashboardCard__header-button" type="button">⋮</button><a class="ic-DashboardCard__link" href="/courses/101"><div class="ic-DashboardCard__header_content"><h3 class="ic-DashboardCard__header-title"><span>Database Systems</span></h3><div class="ic-DashboardCard__header-subtitle">INLS 523</div><div class="ic-DashboardCard__header-term">Fall 2026</div></div></a></div><nav class="ic-DashboardCard__action-container"><a class="ic-DashboardCard__action" href="/courses/101/assignments">A</a></nav></div>
  <div class="ic-DashboardCard"><div class="ic-DashboardCard__header"><div class="ic-DashboardCard__header_image"><div class="ic-DashboardCard__header_hero" style="background:#d97706"></div></div><button class="ic-DashboardCard__header-button" type="button">⋮</button><a class="ic-DashboardCard__link" href="/courses/102"><div class="ic-DashboardCard__header_content"><h3 class="ic-DashboardCard__header-title"><span>User Interface Design</span></h3><div class="ic-DashboardCard__header-subtitle">INLS 718</div><div class="ic-DashboardCard__header-term">Fall 2026</div></div></a></div><nav class="ic-DashboardCard__action-container"><a class="ic-DashboardCard__action" href="/courses/102/assignments">A</a></nav></div>
  <div class="ic-DashboardCard"><div class="ic-DashboardCard__header"><div class="ic-DashboardCard__header_image"><div class="ic-DashboardCard__header_hero" style="background:#7c3aed"></div></div><button class="ic-DashboardCard__header-button" type="button">⋮</button><a class="ic-DashboardCard__link" href="/courses/103"><div class="ic-DashboardCard__header_content"><h3 class="ic-DashboardCard__header-title"><span>Information Visualization</span></h3><div class="ic-DashboardCard__header-subtitle">Information Visualization</div><div class="ic-DashboardCard__header-term">Fall 2026</div></div></a></div><nav class="ic-DashboardCard__action-container"><a class="ic-DashboardCard__action" href="/courses/103/assignments">A</a></nav></div>
</div></div>
</div></div></div><div id="right-side-wrapper"><aside id="right-side"></aside></div></div></div></div>
</div></body></html>`;

(async () => {
  fs.rmSync(__dirname + '/prof14', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof14', {
    channel: 'chromium', headless: true, viewport: { width: 1440, height: 920 }, deviceScaleFactor: 1.5,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const errs = [];
  ctx.on('weberror', (e) => errs.push(e.error().message));
  const dueSoon = new Date(Date.now() + 5 * 3600e3).toISOString();
  const API = {
    '/api/v1/users/self': { id: 1, short_name: 'Manahari' },
    '/api/v1/courses': [
      { id: 101, name: 'Database Systems', course_code: 'INLS 523', term: { name: 'Fall 2026' } },
      { id: 102, name: 'User Interface Design', course_code: 'INLS 718', term: { name: 'Fall 2026' } },
      { id: 103, name: 'Information Visualization', course_code: 'INLS 690', term: { name: 'Fall 2026' } },
    ],
    '/api/v1/users/self/favorites/courses': [{ id: 101 }, { id: 102 }, { id: 103 }],
    '/api/v1/planner/items': [{ plannable_type: 'assignment', plannable_id: 9, course_id: 101, context_name: 'INLS 523', html_url: '/courses/101/assignments/9', plannable: { title: 'Lab 4: Joins', due_at: dueSoon } }],
  };
  await ctx.route('https://test.instructure.com/**', (r) => {
    const u = new URL(r.request().url());
    return u.pathname.startsWith('/api/')
      ? r.fulfill({ contentType: 'application/json', body: 'while(1);' + JSON.stringify(API[u.pathname] ?? []) })
      : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { theme: 'light', tourDone: true } }));
  const p = await ctx.newPage();
  await p.goto('https://test.instructure.com/');
  await p.waitForTimeout(1800);

  // 1. Horizontal nav + More overflow (>7 items)
  const nav = await p.evaluate(() => {
    const r = document.getElementById('cf-top-bar').shadowRoot;
    return [r.querySelectorAll('.hnav__list > li').length, !!r.querySelector('.hnav__more'), r.querySelectorAll('.hnav__menu .row').length].join('|');
  });
  console.log('hnav overflow', nav);
  // The nav sits at the centre of the page (within a few px).
  console.log('nav centred', await p.evaluate(() => {
    const b = document.getElementById('cf-top-bar').shadowRoot.querySelector('.hnav').getBoundingClientRect();
    const r = document.getElementById('cf-top-bar').shadowRoot;
    const W = (q) => { const x = r.querySelector(q).getBoundingClientRect(); return Math.round(x.left) + '-' + Math.round(x.right); };
    void W;
    return Math.abs(Math.round(b.left + b.width / 2 - document.documentElement.clientWidth / 2)) <= 4;
  }));

  // Gutter follows the content width: bigger screens and a hidden panel get more room,
  // the logo stays lined up with the content, and the nav stays (near) centred.
  const gut = () => p.evaluate(() => {
    const c = document.getElementById('content');
    const r = document.getElementById('cf-top-bar').shadowRoot;
    const logo = r.querySelector('.ws__icon').getBoundingClientRect().left;
    const n = r.querySelector('.hnav').getBoundingClientRect();
    return [parseFloat(getComputedStyle(c).paddingLeft), Math.round(logo - (c.getBoundingClientRect().left + parseFloat(getComputedStyle(c).paddingLeft))), Math.round(n.left + n.width / 2 - document.documentElement.clientWidth / 2)].join('|');
  });
  const panelBtn = () => p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('[aria-controls="right-side-wrapper"]').click());
  const g1 = await gut();
  await panelBtn(); await p.waitForTimeout(500);
  const g2 = await gut();
  await p.screenshot({ path: __dirname + '/shots/gutter-1440-nopanel.png' });
  await panelBtn(); await p.waitForTimeout(500);
  await p.setViewportSize({ width: 1920, height: 940 }); await p.waitForTimeout(500);
  const g3 = await gut();
  await p.screenshot({ path: __dirname + '/shots/gutter-1920.png' });
  await p.setViewportSize({ width: 1440, height: 940 }); await p.waitForTimeout(500);
  console.log('gutter', [g1, g2, g3].join(' / '));
  // 2. "Your today" dropdown opens over the cards and shows Up next
  const tbTop = () => p.evaluate(() => Math.round(document.getElementById('cf-view-switch').shadowRoot.querySelector('.tb').getBoundingClientRect().top));
  const before = await tbTop();
  await p.screenshot({ path: __dirname + '/shots/editorial-light-header.png' });
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.today-trigger').click());
  await p.waitForTimeout(300);
  const todayState = await p.evaluate(() => {
    const r = document.getElementById('cf-view-switch').shadowRoot;
    const panel = r.querySelector('.today-panel');
    return [!panel.hidden, panel.textContent.includes('Lab 4: Joins')].join('|');
  });
  console.log('your today', todayState);
  // Gap between Your today and the toolbar; the toolbar (and cards) don't move when it opens.
  const gap = await p.evaluate(() => {
    const r = document.getElementById('cf-view-switch').shadowRoot;
    const B = (s) => r.querySelector(s).getBoundingClientRect();
    return Math.round(B('.tb').top - B('.today-bar').bottom);
  });
  console.log('header gaps', [gap, (await tbTop()) - before].join('|'));
  await p.screenshot({ path: __dirname + '/shots/editorial-light-today.png' });

  // Click outside closes it; then the dialog style
  await p.mouse.click(5, 600);
  await p.waitForTimeout(250);
  console.log('today closed', await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.today-panel').hidden));
  const setSt = (patch) => sw.evaluate(async (patch) => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, ...patch } }); }, patch);
  await setSt({ todayStyle: 'dialog' }); await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.today-trigger').click());
  await p.waitForTimeout(300);
  console.log('today dialog', await p.evaluate(() => {
    const d = document.getElementById('cf-view-switch').shadowRoot.querySelector('.today-dlg');
    return [!!d?.open, !!d?.textContent.includes('Lab 4: Joins')].join('|');
  }));
  await p.screenshot({ path: __dirname + '/shots/editorial-light-today-dialog.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await setSt({ todayStyle: 'dropdown' }); await p.waitForTimeout(500);
  await p.screenshot({ path: __dirname + '/shots/editorial-light-gallery.png' });

  // 3. Oversized borderless search filters cards live
  await p.evaluate(() => {
    const inp = document.getElementById('cf-view-switch').shadowRoot.querySelector('.big-search');
    inp.value = 'Database';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(250);
  const filtered = await p.evaluate(() => [...document.querySelectorAll('.ic-DashboardCard')].filter((c) => getComputedStyle(c).display !== 'none').length);
  console.log('search filtered', filtered);
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.big-search__clear').click());
  await p.waitForTimeout(200);

  // 4. Switch to Split layout + List layout (verifying full width & zero ⋮ overlap!) via Display menu
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.dd[data-k="display"] .dd__btn').click());
  await p.waitForTimeout(200);
  await p.screenshot({ path: __dirname + '/shots/editorial-display-pop.png' });
  await p.evaluate(() => [...document.getElementById('cf-view-switch').shadowRoot.querySelectorAll('.dd__segbtn')].find((b) => b.textContent.trim() === 'Split').click());
  await p.waitForTimeout(300);
  const isSplit = await p.evaluate(() => document.body.classList.contains('cf-layout-split'));
  console.log('split layout', isSplit);
  await p.screenshot({ path: __dirname + '/shots/editorial-light-split.png' });

  // Switch to List view & check card fills full width (>800px) and ⋮ does not overlap title
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.dd[data-k="display"] .dd__btn').click());
  await p.waitForTimeout(150);
  await p.evaluate(() => [...document.getElementById('cf-view-switch').shadowRoot.querySelectorAll('.dd__segbtn')].find((b) => b.textContent.trim() === 'List').click());
  await p.waitForTimeout(300);
  const listGeo = await p.evaluate(() => {
    const card = document.querySelector('.ic-DashboardCard');
    const cr = card.getBoundingClientRect();
    const tr = card.querySelector('.ic-DashboardCard__header-title').getBoundingClientRect();
    const mr = card.querySelector('.ic-DashboardCard__header-button').getBoundingClientRect();
    return [cr.width > 800, mr.left > tr.right].join('|');
  });
  console.log('list layout', listGeo);
  // A subtitle that repeats the title folds away (still in the page); a real code shows.
  console.log('dup subtitle', await p.evaluate(() => {
    const subs = [...document.querySelectorAll('.ic-DashboardCard__header-subtitle')];
    const dup = subs.find((e) => e.textContent === 'Information Visualization');
    const real = subs.find((e) => e.textContent === 'INLS 523');
    return [dup.getBoundingClientRect().width <= 1, real.getBoundingClientRect().width > 20, document.body.contains(dup)].join('|');
  }));
  await p.screenshot({ path: __dirname + '/shots/editorial-light-list.png' });

  // Customize dialog screenshot
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('.tb__btn--cust').click());
  await p.waitForTimeout(350);
  await p.screenshot({ path: __dirname + '/shots/editorial-customize.png' });
  await p.evaluate(() => document.getElementById('cf-customize')?.shadowRoot?.querySelector('.close')?.click());
  await p.waitForTimeout(200);

  // Dark mode editorial list & gallery screenshots
  await sw.evaluate(async () => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, theme: 'dark', view: 'list' } }); });
  await p.reload();
  await p.waitForTimeout(1600);
  await p.screenshot({ path: __dirname + '/shots/editorial-dark-list.png' });
  await sw.evaluate(async () => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, theme: 'dark', view: 'grid', cardLayout: 'gallery' } }); });
  await p.reload();
  await p.waitForTimeout(1600);
  await p.screenshot({ path: __dirname + '/shots/editorial-dark-gallery.png' });

  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
  fs.rmSync(__dirname + '/prof14', { recursive: true, force: true });
})();
