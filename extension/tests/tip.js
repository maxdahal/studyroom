// Every docked-rail tooltip sits beside its own control.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof5', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof5', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE.replace('<title>Dashboard</title>', '<title>Course</title>').replace('<div id="main" class="ic-Layout-columns">', '<div id="main" class="ic-Layout-columns"><div id="left-side"><nav><ul id="section-tabs"><li><a class="home active" href="/courses/2">Home</a></li></ul></nav></div>') }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/courses/2'); await p.waitForTimeout(1800);
  console.log('docked', await p.evaluate(() => document.body.classList.contains('cf-docked')));
  const n = await p.evaluate(() => document.getElementById('cf-rail').shadowRoot.querySelectorAll('[data-tip]').length);
  let bad = 0;
  for (let i = 0; i < n; i++) {
    const r = await p.evaluate((i) => { const el = document.getElementById('cf-rail').shadowRoot.querySelectorAll('[data-tip]')[i]; const b = el.getBoundingClientRect(); return { tip: el.dataset.tip, x: b.x + b.width / 2, y: b.y + b.height / 2, h: b.height, vis: b.width > 0 }; }, i);
    if (!r.vis) continue;
    // Mouse hover now slides the full menu out, so tooltips are for keyboard
    // focus on the icons-only menu.
    await p.keyboard.press('Shift'); await p.evaluate((i) => document.getElementById('cf-rail').shadowRoot.querySelectorAll('[data-tip]')[i].focus(), i); await p.waitForTimeout(120);
    const t = await p.evaluate((i) => { const el = document.getElementById('cf-rail').shadowRoot.querySelectorAll('[data-tip]')[i]; const cs = getComputedStyle(el, '::after'); const pr = el.offsetParent === el ? null : el; return { content: cs.content, top: cs.top, pos: getComputedStyle(el).position }; }, i);
    const ok = t.pos !== 'static';
    if (!ok) bad++;
    console.log(ok ? 'ok ' : 'BAD', r.tip, t.pos);
    if (r.tip.startsWith('Expand')) await p.screenshot({ path: __dirname + '/shots/tip-expand.png', clip: { x: 0, y: 0, width: 320, height: 200 } });
  }
  console.log('bad', bad);
  await ctx.close();
})();
