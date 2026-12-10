// Warm light inside Let's study: zero-shift toggle & disabled-when-off warmth
// slider, click-through amber layer, no extra floating bottom-left banner,
// left-rail active state, Light/Dark switch, and scrim dismissal.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof10', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof10', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1800);
  const top = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-top-bar').shadowRoot), f);
  const T = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-tools').shadowRoot), f);
  console.log('no lamp row', await top(`return !r.querySelector('[data-row="lamp"]')`));
  await top(`(r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn]').click()`); await p.waitForTimeout(400);
  const h0 = await T(`return Math.round(r.querySelector('.tools-pop').getBoundingClientRect().height)`);
  await T(`r.querySelector('.flight .onoff').click()`); await p.waitForTimeout(400);
  const h1 = await T(`return Math.round(r.querySelector('.tools-pop').getBoundingClientRect().height)`);
  console.log('panel', await T(`return [r.querySelector('.flight .onoff').getAttribute('aria-checked'), r.querySelector('.flight__warm').classList.contains('is-off')].join(',')`), 'shift', h1 - h0);
  console.log('quiet', await p.evaluate(() => !document.getElementById('cf-notify')?.shadowRoot?.querySelector('.snack:popover-open')));
  await p.screenshot({ path: __dirname + '/shots/focus-light-panel.png' });
  // Close the pop-up: click-through amber layer stays on with NO extra bottom-left banner.
  await T(`r.querySelector('.mp__close').click()`); await p.waitForTimeout(400);
  const st = await p.evaluate(() => {
    const l = document.getElementById('cf-lamp-light'); const cs = getComputedStyle(l);
    return { pe: cs.pointerEvents, blend: cs.mixBlendMode, hitIsLight: document.elementFromPoint(700, 400) === l, noBanner: !document.getElementById('cf-lamp') };
  });
  console.log('light', JSON.stringify(st));
  console.log('row label', await top(`return (r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn] .row__label').textContent`));
  // Study button stays active while warm light is on.
  console.log('study active', await top(`const b = (r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn]'); return b.classList.contains('is-on') + '|' + [...b.querySelectorAll('.tind')].map(t => t.className.replace('tind tind--','')).join(',')`));
  // Theme: Light | Dark sits left of Let's study in the top bar.
  console.log('theme pick', await top(`return r.querySelector('.top__theme').getAttribute('aria-label')`));
  const themeBefore = await top(`return r.querySelector('.top__theme').getAttribute('aria-label')`);
  await top(`r.querySelector('.top__theme').click()`); await p.waitForTimeout(600);
  console.log('theme after', (await top(`return r.querySelector('.top__theme').getAttribute('aria-label')`)) !== themeBefore);
  // Scrim behind the pop-up; a click on it closes the pop-up.
  await top(`(r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn]').click()`); await p.waitForTimeout(500);
  console.log('scrim', await p.evaluate(() => { const s = document.getElementById('cf-tools').shadowRoot.querySelector('.tools-scrim'); const r = s.getBoundingClientRect(); return [getComputedStyle(s).backgroundColor, r.width === innerWidth && r.height === innerHeight].join('|'); }));
  await p.screenshot({ path: __dirname + '/shots/study-scrim.png' });
  await p.mouse.click(1000, 600); await p.waitForTimeout(400);
  console.log('scrim minimizes', await p.evaluate(() => { const h = document.getElementById('cf-tools'); return !h.classList.contains('is-open') + '|' + h.classList.contains('is-mini'); }));
  console.log('errors', errs.length, errs);
  await ctx.close();
  require('fs').rmSync(__dirname + '/prof10', { recursive: true, force: true });
})();
