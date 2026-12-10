// Canvas notice at the top: our frame moves down, the notice is not restyled.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
let PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]);
PAGE = PAGE.replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '').replace('<body class="ic-app">', '<body class="ic-app"><div id="flash_message_holder" style="position:fixed;top:0;left:0;right:0;z-index:100000"></div>');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof4', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof4', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = [];
  ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(async () => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, backdrop: 'grad:ocean', theme: 'dark', tourDone: true } }); });
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1800);
  const geo = () => p.evaluate(() => { const B = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right)]; }; return { top: B('#cf-top-bar'), cw: B('#content-wrapper'), rsw: B('#right-side-wrapper'), bar: Math.round(document.getElementById('cf-top-bar').getBoundingClientRect().bottom) }; });
  console.log('no notice', JSON.stringify(await geo()));
  await p.screenshot({ path: __dirname + '/shots/layout.png' });
  const before = await p.evaluate(() => document.getElementById('flash_message_holder').getAttribute('style'));
  await p.evaluate(() => { document.getElementById('flash_message_holder').innerHTML = '<ul style="margin:0;padding:0;list-style:none"><li style="padding:14px;background:#0374B5;color:#fff;font:15px sans-serif">Canvas maintenance tonight at 11pm.</li></ul>'; });
  await p.waitForTimeout(500);
  console.log('with notice', JSON.stringify(await geo()));
  console.log('notice untouched', before === await p.evaluate(() => document.getElementById('flash_message_holder').getAttribute('style')));
  await p.screenshot({ path: __dirname + '/shots/notice.png', clip: { x: 0, y: 0, width: 1440, height: 300 } });
  await p.evaluate(() => { document.getElementById('flash_message_holder').innerHTML = ''; }); await p.waitForTimeout(500);
  console.log('cleared', JSON.stringify(await geo()));
  // School alert banner (UNC's #alertFrame): an inline iframe of a light page
  // at the top of #application. No white bands, no gap under it.
  await p.evaluate(() => {
    const f = document.createElement('iframe');
    f.id = 'alertFrame'; f.setAttribute('scrolling', 'no');
    f.style.cssText = 'width:100%;height:48px;border:0';
    f.srcdoc = '<body style="margin:8px"><div style="background:#ff0;padding:2px 0;text-align:center">Informational: Weather - Tornado Watch</div></body>';
    (document.getElementById('application') || document.body).prepend(f);
    // Canvas's hidden helper iframe must stay hidden.
    const h = document.createElement('iframe');
    h.id = 'post_message_forwarding'; h.setAttribute('style', 'display:none;');
    (document.getElementById('application') || document.body).append(h);
  });
  await p.waitForTimeout(600);
  console.log('alert banner', await p.evaluate(() => {
    const f = document.getElementById('alertFrame'); const cs = getComputedStyle(f);
    const gap = Math.round(document.getElementById('wrapper').getBoundingClientRect().top - f.getBoundingClientRect().bottom);
    return [cs.display, cs.colorScheme, gap, f.style.height].join('|');
  }));
  console.log('hidden helper iframe', await p.evaluate(() => getComputedStyle(document.getElementById('post_message_forwarding')).display));
  await p.screenshot({ path: __dirname + '/shots/alert-banner.png', clip: { x: 0, y: 0, width: 1440, height: 200 } });
  console.log('errors', errs.length, errs);
  await ctx.close();
})();
