const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const O = __dirname + '/shots/';
(async () => {
  require('fs').rmSync(__dirname + '/prof8', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof8', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1800);
  const TOP = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-top-bar').shadowRoot), f);
  const T = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-tools').shadowRoot), f);
  const row = () => TOP(`const b = (r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn]'); return [b.querySelector('.row__label').textContent, b.className, b.querySelector('.row__status').textContent, b.getAttribute('aria-label')]`);
  console.log('idle', JSON.stringify(await row()));
  await p.screenshot({ path: O + 'focus-rail-btn.png', clip: { x: 1050, y: 0, width: 390, height: 80 } });
  await TOP(`(r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn]').click()`); await p.waitForTimeout(400);
  await p.screenshot({ path: O + 'focus-ready.png', clip: { x: 460, y: 120, width: 520, height: 660 } });
  console.log('header', await T(`return [!r.querySelector('.fpanel__time, .ftimer-drawer, .fmode'), !r.querySelector('.mp__settings'), !!r.querySelector('.mp__min'), !!r.querySelector('.mp__close')].join('|')`));
  // Warmth slider MUST be disabled when Warm light is OFF and never turn it back on.
  console.log('slider locked', await T(`const s = r.querySelector('.flight__range'); const dis = s.disabled; s.value = '50'; s.dispatchEvent(new Event('input')); return dis + '|' + r.querySelector('.flight .onoff').getAttribute('aria-checked')`));
  await T(`r.querySelector('.snd__pick').click()`);
  await p.waitForFunction(() => [...(document.getElementById('cf-tools')?.shadowRoot?.querySelectorAll('.snd__item') || [])].some((b) => b.textContent.includes('Rain')), null, { timeout: 10000 });
  await T(`[...r.querySelectorAll('.snd__item')].find((b) => b.textContent.includes('Rain')).click()`); await p.waitForTimeout(500);
  console.log('picked, ready', await T(`const b = r.querySelector('.snd__play'); return b.getAttribute('aria-label') + '|' + b.getAttribute('aria-pressed') + '|' + r.querySelector('.fpanel__state').textContent`));
  await T(`r.querySelector('.snd__play').click()`); await p.waitForTimeout(500);
  console.log('audio playing', await T(`const b = r.querySelector('.snd__play'); const n = [...r.querySelectorAll('.tools-pop button')].filter(x => /pause/i.test((x.textContent || '') + ' ' + (x.getAttribute('aria-label') || ''))).length; return b.getAttribute('aria-label') + '|' + b.getAttribute('aria-pressed') + '|' + r.querySelector('.fpanel__state').textContent + '|pauseBtns=' + n`));
  console.log('sound only', JSON.stringify(await row()));
  // Warm light toggle enables slider with 0px layout shift.
  const before = await T(`const b = r.querySelector('.tools-pop').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]`);
  await T(`r.querySelector('.flight .onoff').click()`); await p.waitForTimeout(300);
  const after = await T(`const b = r.querySelector('.tools-pop').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]`);
  console.log('warm shift', `${after[0] - before[0]},${after[1] - before[1]}|enabled=${await T(`return !r.querySelector('.flight__range').disabled`)}`);
  await p.screenshot({ path: O + 'focus-running.png', clip: { x: 460, y: 120, width: 520, height: 660 } });
  // Minimize switches to floating Spotify mini player (no scrim, Canvas clickable),
  // with Play/Pause dead-center in the bar and the bar dead-center over #content-wrapper.
  await T(`r.querySelector('.mp__min').click()`); await p.waitForTimeout(400);
  console.log('mini', await p.evaluate(() => {
    const h = document.getElementById('cf-tools');
    const r = h.shadowRoot;
    const m = r.querySelector('.mp-mini');
    const pop = r.querySelector('.tools-pop');
    const mr = m.getBoundingClientRect();
    const pr = m.querySelector('.mp-mini__play').getBoundingClientRect();
    const cr = document.getElementById('content-wrapper').getBoundingClientRect();
    const playCentered = Math.abs((pr.left + pr.width / 2) - (mr.left + mr.width / 2)) <= 2;
    const barCentered = Math.abs((mr.left + mr.width / 2) - (cr.left + cr.width / 2)) <= 2;
    return [h.classList.contains('is-mini'), !h.classList.contains('is-open'), getComputedStyle(pop).display === 'none', getComputedStyle(m).display === 'grid', m.querySelector('.mp-mini__title').textContent, m.querySelector('.mp-mini__meta').textContent, playCentered, barCentered].join('|');
  }));
  await p.screenshot({ path: O + 'focus-mini.png', clip: { x: 200, y: 760, width: 920, height: 140 } });
  // Expand back to full player, then close with dialog X button (must stop real offscreen audio).
  const offStatus = () => sw.evaluate(() => chrome.runtime.sendMessage({ target: 'cf-offscreen', op: 'status' }).catch(() => ({ playing: false, nodes: 0 })));
  console.log('offscreen playing', JSON.stringify(await offStatus()));
  await T(`r.querySelector('.mp-mini__info').click()`); await p.waitForTimeout(300);
  console.log('expanded', await p.evaluate(() => document.getElementById('cf-tools').classList.contains('is-open')));
  await T(`r.querySelector('.mp__close').click()`); await p.waitForTimeout(600);
  const stDialog = await offStatus();
  console.log('closed dialog', await p.evaluate(() => {
    const h = document.getElementById('cf-tools');
    const r = document.getElementById('cf-view-switch').shadowRoot.querySelector('[data-study-btn]');
    return [!h.classList.contains('is-open'), !h.classList.contains('is-mini'), !r.classList.contains('is-sound')].join('|');
  }) + '|' + !stDialog.playing + '|' + (stDialog.nodes === 0));
  // Re-open, play again, minimize to mini player, then close with mini player X button (must also stop real offscreen audio).
  await TOP(`(r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn]').click()`); await p.waitForTimeout(300);
  await T(`r.querySelector('.snd__play').click()`); await p.waitForTimeout(400);
  await T(`r.querySelector('.mp__min').click()`); await p.waitForTimeout(300);
  await T(`r.querySelector('.mp-mini__close').click()`); await p.waitForTimeout(600);
  const stMini = await offStatus();
  console.log('closed mini', await p.evaluate(() => {
    const h = document.getElementById('cf-tools');
    const r = document.getElementById('cf-view-switch').shadowRoot.querySelector('[data-study-btn]');
    return [!h.classList.contains('is-open'), !h.classList.contains('is-mini'), !r.classList.contains('is-sound')].join('|');
  }) + '|' + !stMini.playing + '|' + (stMini.nodes === 0));
  await p.screenshot({ path: O + 'focus-sound-row.png', clip: { x: 1050, y: 0, width: 390, height: 80 } });
  console.log('ended', JSON.stringify(await row()));

  // Closing the last Canvas tab / browser window without pausing MUST kill offscreen audio and end the session.
  const blank = await ctx.newPage();
  await blank.goto('about:blank');
  await TOP(`(r.querySelector('[data-study-btn]')?r:document.getElementById('cf-view-switch').shadowRoot).querySelector('[data-study-btn]').click()`); await p.waitForTimeout(300);
  await T(`r.querySelector('.snd__play').click()`); await p.waitForTimeout(400);
  const beforeClose = await offStatus();
  await p.close();
  await blank.waitForTimeout(600);
  const afterClose = await sw.evaluate(async () => {
    const docs = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
    const { cfAudio, cfSettings } = await chrome.storage.local.get(['cfAudio', 'cfSettings']);
    return [docs.length === 0, !cfAudio?.playing, !cfSettings?.focusPanel, !cfSettings?.focusMini].join('|');
  });
  console.log('closed tab ends session', beforeClose.playing + '|' + afterClose);

  // Browser quit / startup setup() must also clear warm light and any active session state.
  await sw.evaluate(async () => {
    const { cfSettings = {} } = await chrome.storage.local.get('cfSettings');
    await chrome.storage.local.set({ cfSettings: { ...cfSettings, lamp: true, focusPanel: true, focusMini: true }, cfAudio: { playing: true, kind: 'rain' } });
    await setup();
  });
  const afterQuit = await sw.evaluate(async () => {
    const docs = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
    const { cfAudio, cfSettings } = await chrome.storage.local.get(['cfAudio', 'cfSettings']);
    return [docs.length === 0, !cfAudio?.playing, !cfSettings?.lamp, !cfSettings?.focusPanel, !cfSettings?.focusMini].join('|');
  });
  console.log('quit resets session', afterQuit);

  console.log('errors', errs.length, errs);
  await ctx.close();
})();
