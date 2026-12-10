// Exercise every new control and log errors from page, service worker and offscreen audio.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]);
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof2', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof2', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 940 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = [];
  ctx.on('weberror', (e) => errs.push('weberror: ' + e.error().message));
  ctx.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(`${m.type()} [${m.page()?.url() || 'worker'}]: ${m.text()}`); });
  await ctx.route('https://test.instructure.com/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/api/')) return r.fulfill({ contentType: 'application/json', body: 'while(1);[]' });
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const cdp = await ctx.browser()?.newBrowserCDPSession?.().catch(() => null);
  const p = await ctx.newPage();
  await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1500);
  const R = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-tools').shadowRoot), f);
  await p.evaluate(() => document.getElementById('cf-view-switch').shadowRoot.querySelector('[data-study-btn]').click()); await p.waitForTimeout(400);
  const steps = [
    `r.querySelector('.fbtn--go').click()`, `r.querySelector('.fbtn--go').click()`,
    `r.querySelector('.snd__pick').click()`, `r.querySelectorAll('.snd__item')[3].click()`,
    `r.querySelector('.fbtn--go').click()`,
    `r.querySelector('.snd__pick').click()`, `r.querySelectorAll('.snd__item')[7].click()`,
    `r.querySelector('.fbtn--text:not(.fbtn--end)')?.click()`,
    `r.querySelector('.fbtn--end').click()`,
    `r.querySelector('.snd__pick').click()`, `r.querySelector('.snd__item--none').click()`,
  ];
  for (const s of steps) { try { await R(s); } catch (e) { errs.push('step ' + s + ': ' + e.message.split('\n')[0]); } await p.waitForTimeout(500); }
  // theme toggle in top bar, then course page
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('.top__theme')?.click()); await p.waitForTimeout(800);
  await p.goto('https://test.instructure.com/courses/2'); await p.waitForTimeout(1500);
  for (const t of ctx.backgroundPages().concat(ctx.pages())) errs.push('target: ' + t.url());
  console.log(errs.join('\n') || 'no errors');
  await ctx.close();
})();
