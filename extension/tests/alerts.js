// Deadline banner: 3-day window, red under 24 h, amber 1–3 days,
// Already done / Remind me later / Don't remind me again / Dismiss.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const now = Date.now(), H = 3600e3;
const item = (id, title, ms) => ({ plannable_type: 'assignment', plannable_id: id, plannable: { title, due_at: new Date(now + ms).toISOString() }, course_id: 1, context_name: 'BIO 101', html_url: '/courses/1/assignments/' + id });
const PLANNER = [item(1, 'Lab report', 5 * H), item(2, 'Essay draft', 2 * 24 * H + 3 * H), item(3, 'Far away', 6 * 24 * H)];
(async () => {
  require('fs').rmSync(__dirname + '/prof12', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof12', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url());
    if (u.pathname === '/api/v1/planner/items') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(PLANNER) });
    return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: '[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/');
  await p.waitForFunction(() => document.getElementById('cf-alert')?.shadowRoot?.querySelector('.alert__title'), null, { timeout: 10000 });
  const A = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-alert')?.shadowRoot), f);
  const show = () => A(`if (!r) return 'none'; const a = r.querySelector('.alert'); return [a.className, r.querySelector('.alert__chip')?.textContent, r.querySelector('.alert__title')?.textContent, r.querySelector('.alert__count')?.textContent || ''].join('|')`);
  console.log('first', await show());
  console.log('buttons', await A(`return [...r.querySelectorAll('.alert__actions .abtn')].map(b => b.textContent.trim()).join(',') + '|' + r.querySelector('.alert__dismiss').getAttribute('aria-label')`));
  await p.screenshot({ path: __dirname + '/shots/alert-urgent.png', clip: { x: 200, y: 60, width: 940, height: 300 } });
  await A(`r.querySelector('.abtn--next').click()`); await p.waitForTimeout(200);
  console.log('second', await show());
  await p.screenshot({ path: __dirname + '/shots/alert-soon.png', clip: { x: 200, y: 60, width: 940, height: 300 } });
  await A(`r.querySelector('.alert__dismiss').click()`); await p.waitForTimeout(300);
  console.log('after dismiss', await show());
  await p.reload(); await p.waitForTimeout(2500);
  console.log('after reload', await show());
  console.log('errors', errs.length, errs);
  await ctx.close();
  require('fs').rmSync(__dirname + '/prof12', { recursive: true, force: true });
})();
