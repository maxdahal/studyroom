// Centered non-skippable first-run welcome dialog (3 animated plain-English
// trust points) + 6-step spotlight tour (outside clicks never quit) + replay.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
const O = __dirname + '/shots/';

(async () => {
  require('fs').rmSync(__dirname + '/prof14', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof14', {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const errs = [];
  ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => {
    const u = new URL(r.request().url());
    return u.pathname.startsWith('/api/')
      ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' })
      : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');

  const p = await ctx.newPage();
  await p.goto('https://test.instructure.com/');

  // 1. Centered non-skippable Welcome dialog: user clicks Next -> Next -> Start tour (one slide at a time).
  await p.waitForFunction(() => document.getElementById('cf-tour-prompt')?.shadowRoot?.querySelector('.tp__label')?.textContent === 'No account needed', null, { timeout: 5000 });
  const beat0 = await p.evaluate(() => {
    const r = document.getElementById('cf-tour-prompt').shadowRoot;
    return [r.querySelectorAll('.tp__beat').length === 1, r.querySelector('.tp__label').textContent, r.querySelector('.tp__start').textContent.trim(), r.querySelector('.tp__back').hidden].join('|');
  });

  // Clicking outside on dimmed backdrop or pressing Esc MUST NOT close the welcome dialog.
  await p.mouse.click(120, 120);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  console.log('welcome stays', await p.evaluate(() => !!document.getElementById('cf-tour-prompt')?.shadowRoot?.querySelector('.tp')));

  // Press Next -> slide 2 ("No data is ever collected")
  await p.evaluate(() => document.getElementById('cf-tour-prompt').shadowRoot.querySelector('.tp__start').click());
  await p.waitForTimeout(250);
  await p.screenshot({ path: O + 'tour-prompt.png' });
  const beat1 = await p.evaluate(() => {
    const r = document.getElementById('cf-tour-prompt').shadowRoot;
    return [r.querySelector('.tp__label').textContent, r.querySelector('.tp__start').textContent.trim(), !r.querySelector('.tp__back').hidden].join('|');
  });

  // Press Next -> slide 3 ("Turn it off anytime", button becomes "Start tour")
  await p.evaluate(() => document.getElementById('cf-tour-prompt').shadowRoot.querySelector('.tp__start').click());
  await p.waitForTimeout(250);
  const promptInfo = await p.evaluate(() => {
    const card = document.getElementById('cf-tour-prompt')?.shadowRoot?.querySelector('.tp');
    if (!card) return 'none';
    const r = card.getBoundingClientRect();
    const centered = Math.abs((r.left + r.width / 2) - innerWidth / 2) < 8 && Math.abs((r.top + r.height / 2) - innerHeight / 2) < 8;
    const noX = !card.querySelector('.tp__x');
    const oneAtATime = card.querySelectorAll('.tp__beat').length === 1;
    const beat2 = card.querySelector('.tp__label')?.textContent;
    const btn = card.querySelector('.tp__start')?.textContent?.trim();
    return [true, card.querySelector('.tp__title')?.textContent, centered, noX, oneAtATime, btn, beat2].join('|');
  });
  console.log('beats', [beat0, beat1].join('|'));
  console.log('prompt', promptInfo);

  // 2. Click "Start tour" -> Step 1 spotlights Settings; no Skip/×; outside click MUST NOT quit.
  await p.evaluate(() => document.getElementById('cf-tour-prompt').shadowRoot.querySelector('.tp__start').click());
  await p.waitForTimeout(400);
  const step1 = await p.evaluate(() => {
    const r = document.getElementById('cf-tour')?.shadowRoot;
    const card = r?.querySelector('.tour__card');
    const spot = r?.querySelector('.tour__spot');
    const sr = spot?.getBoundingClientRect();
    const cr = card?.getBoundingClientRect();
    const belowSpot = !!(sr && cr && cr.top >= sr.bottom - 2);
    const nonSkippable = !card?.querySelector('.tbtn--ghost') && !card?.querySelector('.tp__x');
    return [!!card, card?.querySelector('.tour__count')?.textContent, card?.dataset.step, !document.getElementById('cf-tour-prompt'), !!sr && sr.width > 20, belowSpot, nonSkippable].join('|');
  });
  console.log('step1', step1);
  await p.screenshot({ path: O + 'tour-step.png' });

  await p.mouse.click(720, 450);
  await p.waitForTimeout(250);
  console.log('outside click stays', await p.evaluate(() => {
    const card = document.getElementById('cf-tour')?.shadowRoot?.querySelector('.tour__card');
    return [!!card, card?.dataset.step].join('|');
  }));

  // 3. Step through ALL 6 steps via Next -> Done; tourDone is only saved on completion.
  const visited = [];
  for (let i = 0; i < 8; i++) {
    const cur = await p.evaluate(() => {
      const card = document.getElementById('cf-tour')?.shadowRoot?.querySelector('.tour__card');
      if (!card) return null;
      return { step: card.dataset.step, btn: card.querySelector('.tbtn--primary')?.textContent?.trim() || '' };
    });
    if (!cur) break;
    visited.push(cur.step);
    if (i === 2) {
      await p.mouse.click(720, 500);
      await p.waitForTimeout(200);
    }
    await p.evaluate(() => document.getElementById('cf-tour')?.shadowRoot?.querySelector('.tour__card .tbtn--primary')?.click());
    await p.waitForTimeout(220);
    if (cur.btn === 'Done') break;
  }
  const doneState = await p.evaluate(() => !document.getElementById('cf-tour'));
  const savedDone = await sw.evaluate(async () => !!(await chrome.storage.local.get('cfSettings')).cfSettings?.tourDone);
  console.log('visited', visited.join(','));
  console.log('finished', [visited.length, doneState, savedDone].join('|'));

  // 4. Reload: welcome dialog must NOT reappear once tourDone is true.
  await p.reload();
  await p.waitForTimeout(2000);
  console.log('no re-prompt', !await p.evaluate(() => !!document.getElementById('cf-tour-prompt')));

  // 5. Replay anytime from Settings' ⓘ Info button -> About dialog -> "Take a tour"; outside click stays; × exits cleanly on replay.
  await p.evaluate(() => (async () => { document.getElementById('cf-top-bar').shadowRoot.querySelector('.settings-btn').click(); await new Promise((r) => setTimeout(r, 400)); document.getElementById('cf-settings').shadowRoot.querySelector('.side__info').click(); })());
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('cf-about').shadowRoot.querySelector('.about-tour').click());
  await p.waitForTimeout(400);
  await p.mouse.click(720, 450);
  await p.waitForTimeout(200);
  const replayed = await p.evaluate(() => !!document.getElementById('cf-tour')?.shadowRoot?.querySelector('.tour__card'));
  await p.evaluate(() => document.getElementById('cf-tour').shadowRoot.querySelector('.tp__x').click());
  await p.waitForTimeout(250);
  const xClosed = await p.evaluate(() => !document.getElementById('cf-tour'));
  console.log('replay', [replayed, xClosed].join('|'));

  console.log('errors', errs.length, errs);
  await ctx.close();
  require('fs').rmSync(__dirname + '/prof14', { recursive: true, force: true });
})();
