// Shuffle covers: from Display → Covers, and on its own once a period.
const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const CARDS = [11, 12, 13].map((id) => `<div class="ic-DashboardCard"><a class="ic-DashboardCard__link" href="/courses/${id}"><div class="ic-DashboardCard__header_hero"></div><h3 class="ic-DashboardCard__header-title">Course ${id}</h3></a></div>`).join('');
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace('cards', CARDS);
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof15', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof15', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  await ctx.route('https://picsum.photos/**', (r) => r.fulfill({ status: 404, body: '' }));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(2000);
  const covers = () => sw.evaluate(async () => { const { cfCourses = {} } = await chrome.storage.local.get('cfCourses'); return ['11', '12', '13'].map((id) => cfCourses[id]?.cover || ''); });
  const V = (f) => p.evaluate((f) => new Function('r', f)(document.getElementById('cf-view-switch').shadowRoot), f);
  await V(`r.querySelector('.dd[data-k="display"] .dd__btn').click()`); await p.waitForTimeout(200);
  console.log('menu', await V(`return [...r.querySelectorAll('.dd__item--action')].map(b => b.textContent.trim()).filter(t => t.startsWith('Shuffle')).length`));
  await V(`[...r.querySelectorAll('.dd__item--action')].find(b => b.textContent.trim().startsWith('Shuffle')).click()`); await p.waitForTimeout(400);
  const a = await covers();
  console.log('shuffled', a.every(Boolean), new Set(a).size === 3);
  await V(`r.querySelector('.dd[data-k="display"] .dd__btn')?.click()`); await p.waitForTimeout(100);
  await V(`[...r.querySelectorAll('.dd__item--action')].find(b => b.textContent.trim().startsWith('Shuffle'))?.click()`); await p.waitForTimeout(400);
  const b = await covers();
  console.log('again differs', a.every((c, i) => c !== b[i]));
  // On its own: daily, last shuffle two days ago → new covers on next visit.
  await sw.evaluate(async () => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, coverShuffle: 'day', coverShuffledAt: Date.now() - 2 * 86400e3 } }); });
  await p.reload(); await p.waitForTimeout(3500);
  const c = await covers();
  console.log('auto', b.some((x, i) => x !== c[i]), await sw.evaluate(async () => { const { cfSettings } = await chrome.storage.local.get('cfSettings'); return Date.now() - cfSettings.coverShuffledAt < 60e3; }));
  await p.reload(); await p.waitForTimeout(3500);
  const d = await covers();
  console.log('not twice', c.every((x, i) => x === d[i]));
  // Click Home → Customize: verify BOTH Themes and Picture Covers (packs + auto-shuffle) show in one dialog.
  await V(`r.querySelector('.tb__btn--cust').click()`);
  await p.waitForTimeout(600);
  const cust = await p.evaluate(() => {
    const r = document.getElementById('cf-settings')?.shadowRoot;
    if (!r) return 'no dialog';
    const d = r.querySelector('.drawer');
    const themes = r.querySelectorAll('input[name="cf-theme"]').length;
    const packs = r.querySelectorAll('.pack').length;
    const s = r.querySelector('[aria-label="Shuffle covers on their own"]');
    const opts = s ? [...s.querySelectorAll('.pick__opt')].map((b) => b.textContent + ':' + b.getAttribute('aria-pressed')).join(',') : 'none';
    return [d?.open, themes, packs, opts].join('|');
  });
  console.log('customize', cust);
  // One window: Customize opens Settings at Appearance; no second dialog, compact 40px nav.
  const merged = await p.evaluate(() => {
    const r = document.getElementById('cf-settings').shadowRoot;
    const cur = r.querySelector('.side__btn[aria-current="page"]');
    return [!document.getElementById('cf-' + 'customize'), cur?.textContent.trim(), Math.round(cur?.getBoundingClientRect().height || 0), !r.querySelector('.savebar')].join('|');
  });
  console.log('one window', merged);
  await p.evaluate(() => [...document.getElementById('cf-settings').shadowRoot.querySelectorAll('.side__btn')].find((b) => b.textContent.trim() === 'Covers').click());
  await p.waitForTimeout(400);
  // A share code must not carry image links (they could point at a tracker).
  const imported = await p.evaluate(async () => {
    const r = document.getElementById('cf-settings').shadowRoot;
    const code = 'CFTHEME1:' + btoa(JSON.stringify({ cf: 'canvas-flow-theme', v: 1, name: 'Mixed', covers: ['preset:gradient', 'https://tracker.example/p.gif'] }));
    const ta = r.querySelector('textarea[aria-label="Share code"]'); ta.value = code;
    [...r.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Import code').click();
    await new Promise((res) => setTimeout(res, 400));
    return [...r.querySelectorAll('img')].some((i) => i.src.includes('tracker.example'));
  });
  const savedThemes = await sw.evaluate(async () => { const { cfThemes = [] } = await chrome.storage.local.get('cfThemes'); return cfThemes; });
  console.log('import links', imported, JSON.stringify(savedThemes[0]?.covers || []));
  await p.screenshot({ path: __dirname + '/shots/customize-covers.png' });

  // Local custom picture uploads: upload 2 images -> stored cleanly in cfUploads -> Apply to courses -> remove & clear.
  const uploadNote = await p.evaluate(() => document.getElementById('cf-settings').shadowRoot.querySelector('.upload-privacy')?.textContent || '');
  await p.evaluate(async () => {
    const mk = (color, name) => new Promise((res) => {
      const c = document.createElement('canvas'); c.width = 320; c.height = 180;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 320, 180);
      grad.addColorStop(0, color[0]); grad.addColorStop(1, color[1]);
      g.fillStyle = grad; g.fillRect(0, 0, 320, 180);
      c.toBlob((blob) => res(new File([blob], name, { type: 'image/png' })), 'image/png');
    });
    const files = [await mk(['#3b82f6', '#1e3a8a'], 'ocean.png'), await mk(['#f59e0b', '#9a3412'], 'sunset.png')];
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    const input = document.getElementById('cf-settings').shadowRoot.querySelector('.upload-box input[type="file"]');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForFunction(() => document.getElementById('cf-settings')?.shadowRoot?.querySelectorAll('.upload-tile').length === 2, null, { timeout: 8000 });
  await p.evaluate(() => document.getElementById('cf-settings').shadowRoot.querySelector('[data-k="apply-uploads"]').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const r = document.getElementById('cf-settings').shadowRoot;
    r.querySelector('.upload-box').scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(200);
  await p.screenshot({ path: __dirname + '/shots/customize-uploads.png' });
  const upState = await sw.evaluate(async () => {
    const { cfUploads = {}, cfCourses = {} } = await chrome.storage.local.get(['cfUploads', 'cfCourses']);
    const uIds = Object.keys(cfUploads);
    const refs = ['11', '12', '13'].map((id) => cfCourses[id]?.cover || '');
    const allRefs = refs.every((c) => c.startsWith('upload:') && uIds.includes(c.slice(7)));
    return [uIds.length, allRefs, Object.values(cfUploads).every((u) => u.data.startsWith('data:image/jpeg;base64,'))].join('|');
  });
  const cardBgOk = await p.evaluate(() => [...document.querySelectorAll('.ic-DashboardCard__header_hero')].every((el) => /data:image\/jpeg;base64,/.test(getComputedStyle(el).backgroundImage)));
  console.log('uploads', [uploadNote.includes('only on your computer'), upState, cardBgOk].join('|'));

  // Remove one photo, then Clear all: local storage and course refs clean up completely.
  await p.evaluate(() => document.getElementById('cf-settings').shadowRoot.querySelector('.upload-tile__del').click());
  await p.waitForTimeout(300);
  const afterDel = await sw.evaluate(async () => Object.keys((await chrome.storage.local.get({ cfUploads: {} })).cfUploads).length);
  await p.evaluate(() => document.getElementById('cf-settings').shadowRoot.querySelector('.upload-clear').click());
  await p.waitForTimeout(300);
  const afterClear = await sw.evaluate(async () => {
    const { cfUploads = {}, cfCourses = {} } = await chrome.storage.local.get(['cfUploads', 'cfCourses']);
    const anyLeft = Object.values(cfCourses).some((c) => c?.cover?.startsWith('upload:'));
    return [Object.keys(cfUploads).length === 0, !anyLeft].join('|');
  });
  console.log('uploads cleanup', [afterDel === 1, afterClear].join('|'));

  await p.evaluate(() => [...document.getElementById('cf-settings').shadowRoot.querySelectorAll('.side__btn')].find((b) => b.textContent.trim() === 'Appearance').click());
  await p.waitForTimeout(300);
  // Scroll to Cover style & Stickers tray, verify all 13 options and multi-select toggle + clear.
  const stickersCount = await p.evaluate(() => {
    const r = document.getElementById('cf-settings').shadowRoot;
    const tray = r.querySelector('.seg--stickers');
    tray?.scrollIntoView({ block: 'center' });
    for (const v of ['bows', 'stars', 'cafe']) tray?.querySelector(`input[name="cf-sticker"][value="${v}"]`)?.click();
    return tray ? tray.querySelectorAll('input[name="cf-sticker"]').length : 0;
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: __dirname + '/shots/customize-stickers.png' });
  const multiSticker = await p.evaluate(() => {
    const r = document.getElementById('cf-settings').shadowRoot;
    const picked = [...r.querySelectorAll('input[name="cf-sticker"]:checked')].map((i) => i.value).join(',');
    const css = document.getElementById('cf-style-cards')?.textContent || '';
    const cardsWithStickers = (css.match(/\.ic-DashboardCard__header_image::before/g) || []).length;
    return [picked, cardsWithStickers].join('|');
  });
  await p.evaluate(() => document.getElementById('cf-settings').shadowRoot.querySelector('input[name="cf-sticker"][value="none"]').click());
  await p.waitForTimeout(200);
  const clearedSticker = await p.evaluate(() => [...document.getElementById('cf-settings').shadowRoot.querySelectorAll('input[name="cf-sticker"]:checked')].map((i) => i.value).join(','));
  console.log('stickers', [stickersCount, multiSticker, clearedSticker].join('|'));

  console.log('errors', errs.length, errs.slice(0, 3));
  await ctx.close();
})();
