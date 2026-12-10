const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '').replace('height:500px', 'height:120px');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof6', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof6', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  for (const th of ['dark', 'light']) {
    await sw.evaluate(async (th) => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, theme: th, backdrop: '', tourDone: true } }); }, th);
    const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1800);
    const g = await p.evaluate(() => { const r = document.getElementById('content-wrapper').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }; });
    console.log(th, JSON.stringify(g), 'gap to bottom', g.vh - g.bottom);
    await p.mouse.wheel(0, 900); await p.waitForTimeout(400);
    const g2 = await p.evaluate(() => { const r = document.getElementById('content-wrapper').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; });
    console.log('  after scroll', JSON.stringify(g2));
    if (th === 'light') await p.screenshot({ path: __dirname + '/shots/hug.png' });
    await p.close();
  }
  await ctx.close();
})();
