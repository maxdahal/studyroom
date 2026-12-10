// Warm theme presets (cozy, paper, sage), reading text size & line spacing,
// chrome.storage.sync mirroring, and clean OFF teardown.
const { chromium } = require('playwright');
const fs = require('fs');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const PAGE = `<!doctype html><html><head><title>Course Page</title></head><body class="ic-app">
<a id="skip_navigation_link" href="#content">Skip</a>
<div id="application" class="ic-app">
<header class="ic-app-header"><ul id="menu">
<li class="ic-app-header__menu-list-item"><a id="global_nav_dashboard_link" href="/"><span class="menu-item__text">Dashboard</span></a></li>
<li class="ic-app-header__menu-list-item ic-app-header__menu-list-item--active"><a id="global_nav_courses_link" href="/courses"><span class="menu-item__text">Courses</span></a></li>
<li><a id="global_nav_profile_link" href="#"><span class="menu-item__text">Account</span></a></li>
</ul></header>
<div id="wrapper" class="ic-Layout-wrapper"><div id="main" class="ic-Layout-columns"><div id="not_right_side"><div id="content-wrapper"><div id="content"><div class="show-content user_content"><p id="p1">First paragraph of course reading.</p><p id="p2">Second paragraph of course reading.</p></div></div></div></div></div></div>
</div></body></html>`;

(async () => {
  fs.rmSync(__dirname + '/prof-presets', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof-presets', {
    channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  await ctx.route('https://test.instructure.com/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/api/')) return r.fulfill({ contentType: 'application/json', body: 'while(1);[]' });
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('https://test.instructure.com/courses/42/pages/intro');
  await p.waitForTimeout(1400);

  const S = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-settings').shadowRoot), f);
  await p.evaluate(() => document.getElementById('cf-top-bar').shadowRoot.querySelector('.ws').click());
  await p.waitForTimeout(700);

  // 1. All 8 theme cards present; test Cozy Dark, Warm Paper, Sage
  const themeCount = await S(`return r.querySelectorAll('input[name="cf-theme"]').length`);
  console.log('themes', themeCount);
  await S(`r.querySelector('input[name="cf-theme"][value="cozy"]').click()`);
  await p.waitForTimeout(200);
  console.log('cozy', await p.evaluate(() => [document.body.classList.contains('cf-theme-cozy'), document.body.classList.contains('cf-dark')]));
  await S(`r.querySelector('input[name="cf-theme"][value="paper"]').click()`);
  await p.waitForTimeout(200);
  console.log('paper', await p.evaluate(() => [document.body.classList.contains('cf-theme-paper'), document.body.classList.contains('cf-theme-light'), document.body.classList.contains('cf-dark')]));
  await S(`r.querySelector('input[name="cf-theme"][value="sage"]').click()`);
  await p.waitForTimeout(200);
  console.log('sage', await p.evaluate(() => [document.body.classList.contains('cf-theme-sage'), document.body.classList.contains('cf-theme-light'), document.body.classList.contains('cf-dark')]));

  // 2. Focus -> Reading: Text size & Line spacing
  await S(`[...r.querySelectorAll('.side__btn')].find(b=>b.textContent.includes('Focus')).click()`);
  await p.waitForTimeout(250);
  await S(`r.querySelector('input[name="cf-fontSize"][value="large"]').click()`);
  await S(`r.querySelector('input[name="cf-lineSpacing"][value="relaxed"]').click()`);
  await p.waitForTimeout(250);
  console.log('reading', await p.evaluate(() => {
    const cs = getComputedStyle(document.getElementById('p1'));
    return [document.body.classList.contains('cf-size-large'), document.body.classList.contains('cf-space-relaxed'), cs.fontSize, (parseFloat(cs.lineHeight) / parseFloat(cs.fontSize)).toFixed(2)];
  }));

  // 3. Changes save as you make them: chrome.storage.sync already has cfSyncSettings
  await p.waitForTimeout(600);
  const synced = await sw.evaluate(async () => (await chrome.storage.sync.get('cfSyncSettings')).cfSyncSettings);
  console.log('sync', synced?.theme, synced?.fontSize, synced?.lineSpacing);

  // 4. Master OFF strips all cf-* classes including size/spacing
  await S(`r.querySelector('.master').click()`);
  await p.waitForTimeout(300);
  console.log('off', await p.evaluate(() => [...document.body.classList].filter((c) => c.startsWith('cf-')).length));

  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
})();
