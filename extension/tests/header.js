// Canvas's header buttons (Switch to new dashboard view, Dashboard Options):
// tucked away but still in the page, reachable from Display → Canvas, which
// presses the real buttons. Toolbar starts with a "Filter" title.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1])
  .replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '')
  .replace('<div class="ic-Dashboard-header__layout"><h1>Dashboard', `<div class="ic-Dashboard-header__layout"><span class="hdr"><h1 class="ic-Dashboard-header__title">Dashboard</h1><span class="ic-Dashboard-header__actions"><button data-testid="switch-to-new-dashboard-button" onclick="window.__new=(window.__new||0)+1">Switch to new dashboard view</button><button data-testid="dashboard-options-button" onclick="window.__opt=(window.__opt||0)+1">Dashboard Options</button></span></span><h1 hidden>`);
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof13', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof13', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(2000);
  const V = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-view-switch').shadowRoot), f);
  console.log('header', await p.evaluate(() => { const a = document.querySelector('.ic-Dashboard-header__actions'); const t = document.querySelector('.ic-Dashboard-header__title'); return [!!a, getComputedStyle(a).visibility, a.getBoundingClientRect().width <= 1, getComputedStyle(t).visibility, t.getBoundingClientRect().height > 0].join('|'); }));
  console.log('toolbar', await V(`return [!r.querySelector('.tb__head'), !r.querySelector('.dd[data-k="sort"]'), r.querySelectorAll('.tb__btn').length].join('|')`));
  await V(`r.querySelector('.dd[data-k="display"] .dd__btn').click()`); await p.waitForTimeout(200);
  console.log('canvas group', await V(`return [...r.querySelectorAll('.dd[data-k="display"] .dd__group')].pop().querySelectorAll('.dd__item').length + '|' + [...r.querySelectorAll('.dd[data-k="display"] .dd__item--action')].map(b => b.getAttribute('role') + ':' + b.textContent.trim()).join(',')`));
  await p.screenshot({ path: __dirname + '/shots/toolbar-canvas.png', clip: { x: 200, y: 60, width: 940, height: 680 } });
  await V(`[...r.querySelectorAll('.dd__item--action')].find(b => b.textContent.includes('Dashboard options')).click()`); await p.waitForTimeout(200);
  console.log('pressed', await p.evaluate(() => window.__opt || 0));
  console.log('errors', errs.length, errs);
  await ctx.close();
  require('fs').rmSync(__dirname + '/prof13', { recursive: true, force: true });
})();
