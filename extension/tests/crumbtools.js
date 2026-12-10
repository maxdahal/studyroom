// Canvas's breadcrumb-row buttons (Immersive Reader) sit in our top bar right
// after the breadcrumbs (no empty band above the page), and today's classes
// show as chips in the middle of the top bar.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace('<div id="wrapper" class="ic-Layout-wrapper">',
  '<div id="wrapper" class="ic-Layout-wrapper"><div class="ic-app-nav-toggle-and-crumbs no-print" style="display:flex"><nav class="ic-app-crumbs">Crumbs</nav><div class="right-of-crumbs"><div id="immersive_reader_mount_point"><button type="button" style="height:38px;padding:0 14px">Immersive Reader</button></div></div></div>');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof17', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof17', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(async () => {
    const d = new Date().getDay();
    await chrome.storage.local.set({ cfClasses: [{ id: 'a', courseId: '', title: 'INLS 778', days: [d], start: '23:50', end: '23:59', room: 'Manning 208' }] });
  });
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/courses/1'); await p.waitForTimeout(2200);
  const r = await p.evaluate(() => {
    const bar = document.getElementById('cf-top-bar').getBoundingClientRect();
    const root = document.getElementById('cf-top-bar').shadowRoot;
    const crumbs = root.querySelector('.crumbs').getBoundingClientRect();
    const btn = document.querySelector('#immersive_reader_mount_point button').getBoundingClientRect();
    const main = document.getElementById('main').getBoundingClientRect();
    const today = root.querySelector('.today')?.getBoundingClientRect();
    return {
      inBar: btn.top >= bar.top && btn.bottom <= bar.bottom,
      afterCrumbs: btn.left >= crumbs.right && btn.left - crumbs.right < 40,
      noBand: Math.round(main.top - bar.bottom) <= 1,
      todayMid: !!today && Math.abs((today.left + today.right) / 2 - (bar.left + bar.right) / 2) < 4,
      chip: root.querySelector('.today .cls__title')?.textContent,
    };
  });
  console.log('tools', r.inBar, r.afterCrumbs, r.noBand);
  console.log('today', r.todayMid, r.chip);
  await p.screenshot({ path: __dirname + '/shots/crumbtools.png', clip: { x: 0, y: 0, width: 1440, height: 160 } });
  // Course home with Canvas's big title bar: both tools in one container there.
  const PAGE2 = PAGE.replace('<div id="dashboard">', '<div class="header-bar page-toolbar as-course-home"><div class="page-toolbar-start"><div class="page-heading"><h1 class="course-title">ILS MS Student Resources</h1></div></div><div class="page-toolbar-end"><div class="buttons"></div></div></div><div id="dashboard">')
    .replace('<div id="wrapper"', '<nav><ul id="section-tabs"><li class="section"><a href="/courses/1">Home</a></li><li class="section"><a id="notebook-link" class="notebook" href="/courses/1/notebook">Notebook</a></li></ul></nav><div id="wrapper"');
  await ctx.unroute('https://test.instructure.com/**');
  await ctx.route('https://test.instructure.com/**', (rt) => { const u = new URL(rt.request().url()); return u.pathname.startsWith('/api/') ? rt.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : rt.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE2 }); });
  await p.reload(); await p.waitForTimeout(2200);
  const t = await p.evaluate(() => {
    const box = document.getElementById('cf-page-tools');
    const h1 = document.querySelector('.course-title').getBoundingClientRect();
    const b = box?.getBoundingClientRect();
    return { both: !!box && !!box.querySelector('#immersive_reader_mount_point') && !!box.querySelector('#notebook-link'),
      sameRow: !!b && Math.abs((b.top + b.bottom) / 2 - (h1.top + h1.bottom) / 2) < 12,
      right: !!b && b.left > h1.right };
  });
  console.log('title bar', t.both, t.sameRow, t.right);
  await p.screenshot({ path: __dirname + '/shots/pagetools.png', clip: { x: 0, y: 0, width: 1440, height: 220 } });
  // OFF puts both back where Canvas had them.
  await p.evaluate(() => window.CF?.save ? 0 : 0);
  const back = await sw.evaluate(async () => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, enabled: false } }); });
  await p.waitForTimeout(800);
  console.log('off restores', await p.evaluate(() => !document.getElementById('cf-page-tools') && !!document.querySelector('#section-tabs #notebook-link') && !!document.querySelector('.right-of-crumbs #immersive_reader_mount_point')));
  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
})();
