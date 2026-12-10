// Chrome Web Store screenshots (1280x800) from a fake Canvas page.
// Not part of CI. Run: node tests/store-shots.js  -> store-assets/*.png (2x, scaled down after)
// Website shots: node tests/store-shots.js site <studyroom-site>/assets/shots  (1440x900 at 1.5x)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const EXT = path.resolve(__dirname, '..');
const SITE = process.argv[2] === 'site';
const UI = process.argv[2] === 'ui';
const AUDIT = process.argv[2] === 'audit'; // control sizes -> stdout // design review: toolbar + menus -> argv[3]
const OUT = (SITE || UI || AUDIT) ? path.resolve(process.argv[3]) : path.resolve(__dirname, '..', 'store-assets');

const COURSES = [
  [101, 'Database Systems', 'INLS 523'],
  [102, 'User Interface Design', 'INLS 718'],
  [103, 'Information Visualization', 'INLS 690'],
  [104, 'Research Methods', 'INLS 881'],
  [105, 'Human Information Interaction', 'INLS 500'],
  [106, 'Digital Libraries', 'INLS 735'],
];
const card = ([id, name, code]) => `<div class="ic-DashboardCard"><div class="ic-DashboardCard__header"><div class="ic-DashboardCard__header_image"><div class="ic-DashboardCard__header_hero" style="background:#4a6"></div></div><button class="ic-DashboardCard__header-button" type="button">⋮</button><a class="ic-DashboardCard__link" href="/courses/${id}"><div class="ic-DashboardCard__header_content"><h3 class="ic-DashboardCard__header-title"><span>${name}</span></h3><div class="ic-DashboardCard__header-subtitle">${code}</div><div class="ic-DashboardCard__header-term">Fall 2026</div></div></a></div><nav class="ic-DashboardCard__action-container"><a class="ic-DashboardCard__action" href="/courses/${id}/assignments" aria-label="assignments"><svg viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M360-240h240q17 0 28.5-11.5T640-280q0-17-11.5-28.5T600-320H360q-17 0-28.5 11.5T320-280q0 17 11.5 28.5T360-240Zm0-160h240q17 0 28.5-11.5T640-440q0-17-11.5-28.5T600-480H360q-17 0-28.5 11.5T320-440q0 17 11.5 28.5T360-400ZM240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h287q16 0 30.5 6t25.5 17l194 194q11 11 17 25.5t6 30.5v447q0 33-23.5 56.5T720-80H240Zm280-560v-160H240v640h480v-440H560q-17 0-28.5-11.5T520-640ZM240-800v200-200 640-640Z"/></svg></a><a class="ic-DashboardCard__action" href="/courses/${id}/discussion_topics" aria-label="discussion_topics"><svg viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="m240-240-92 92q-19 19-43.5 8.5T80-177v-623q0-33 23.5-56.5T160-880h640q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H240Zm-34-80h594v-480H160v525l46-45Zm-46 0v-480 480Zm120-80h240q17 0 28.5-11.5T560-440q0-17-11.5-28.5T520-480H280q-17 0-28.5 11.5T240-440q0 17 11.5 28.5T280-400Zm0-120h400q17 0 28.5-11.5T720-560q0-17-11.5-28.5T680-600H280q-17 0-28.5 11.5T240-560q0 17 11.5 28.5T280-520Zm0-120h400q17 0 28.5-11.5T720-680q0-17-11.5-28.5T680-720H280q-17 0-28.5 11.5T240-680q0 17 11.5 28.5T280-640Z"/></svg></a><a class="ic-DashboardCard__action" href="/courses/${id}/files" aria-label="files"><svg viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h287q16 0 30.5 6t25.5 17l194 194q11 11 17 25.5t6 30.5v447q0 33-23.5 56.5T720-80H240Zm280-560v-160H240v640h480v-440H560q-17 0-28.5-11.5T520-640ZM240-800v200-200 640-640Z"/></svg></a></nav></div>`;
const PAGE = `<!doctype html><html><head><title>Dashboard</title><style>body{margin:0}#not_right_side{display:flex}#content-wrapper{flex:1}#right-side-wrapper{width:288px}.ic-DashboardCard{width:262px;margin:36px 0 0 36px}.ic-DashboardCard__header{position:relative}.ic-DashboardCard__header-button{position:absolute;top:12px;right:12px}</style></head><body class="ic-app">
<div id="application" class="ic-app">
<header class="ic-app-header"><ul id="menu">
<li class="ic-app-header__menu-list-item ic-app-header__menu-list-item--active"><a id="global_nav_dashboard_link" href="/"><span class="menu-item__text">Dashboard</span></a></li>
<li><a id="global_nav_courses_link" href="/courses"><span class="menu-item__text">Courses</span></a></li>
<li><a id="global_nav_calendar_link" href="/calendar"><span class="menu-item__text">Calendar</span></a></li>
<li><a id="global_nav_conversations_link" href="/conversations"><span class="menu-item__text">Inbox</span><span class="menu-item__badge">2</span></a></li>
<li><a id="global_nav_help_link" href="#"><span class="menu-item__text">Help</span></a></li>
<li><a id="global_nav_profile_link" href="#"><span class="menu-item__text">Account</span></a></li>
</ul></header>
<div id="wrapper" class="ic-Layout-wrapper"><div id="main" class="ic-Layout-columns"><div id="not_right_side"><div id="content-wrapper"><div id="content"><div id="dashboard">
<div class="ic-Dashboard-header__layout"><h1 class="ic-Dashboard-header__title">Dashboard</h1></div>
<div class="ic-DashboardCard__box"><div class="ic-DashboardCard__box__container">${COURSES.map(card).join('')}</div></div>
</div></div></div><div id="right-side-wrapper"><aside id="right-side"></aside></div></div></div></div>
</div></body></html>`;

const at = (h) => new Date(Date.now() + h * 3600e3).toISOString();
const API = {
  '/api/v1/users/self': { id: 1, name: 'Alex Rivera', short_name: 'Alex' },
  '/api/v1/courses': COURSES.map(([id, name, code]) => ({ id, name, course_code: code, term: { name: 'Fall 2026' } })),
  '/api/v1/users/self/favorites/courses': COURSES.map(([id]) => ({ id })),
  '/api/v1/planner/items': [
    { plannable_type: 'assignment', plannable_id: 9, course_id: 101, context_name: 'INLS 523', html_url: '/courses/101/assignments/9', plannable: { title: 'Lab 4: Joins', due_at: at(30) } },
    { plannable_type: 'assignment', plannable_id: 10, course_id: 102, context_name: 'INLS 718', html_url: '/courses/102/assignments/10', plannable: { title: 'Usability test plan', due_at: at(52) } },
    { plannable_type: 'quiz', plannable_id: 11, course_id: 103, context_name: 'INLS 690', html_url: '/courses/103/quizzes/11', plannable: { title: 'Color & perception quiz', due_at: at(76) } },
  ],
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const prof = path.join(__dirname, 'prof-store');
  fs.rmSync(prof, { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(prof, {
    channel: 'chromium', headless: true, viewport: SITE ? { width: 1440, height: 900 } : { width: 1280, height: 800 }, deviceScaleFactor: SITE ? 1.5 : 2,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  await ctx.route('https://canvas.example.edu.instructure.com/**', (r) => {
    const u = new URL(r.request().url());
    return u.pathname.startsWith('/api/')
      ? r.fulfill({ contentType: 'application/json', body: 'while(1);' + JSON.stringify(API[u.pathname] ?? []) })
      : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const set = (patch) => sw.evaluate(async (patch) => { const { cfSettings = {} } = await chrome.storage.local.get('cfSettings'); await chrome.storage.local.set({ cfSettings: { ...cfSettings, ...patch } }); }, patch);
  await set({ theme: 'light', tourDone: true, coverStyle: 'curated', classesHintDismissed: true });
  const p = await ctx.newPage();
  const go = async () => { await p.goto('https://canvas.example.edu.instructure.com/'); await p.waitForTimeout(2200); };
  const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
  const view = (f) => p.evaluate(new Function(`const r = document.getElementById('cf-view-switch').shadowRoot; ${f}`));

  // Real mouse clicks, so no keyboard focus rings show in the shots.
  const clickIn = async (host, selector, text) => {
    const box = await p.evaluate(([host, selector, text]) => {
      const r = document.getElementById(host).shadowRoot;
      const el = [...r.querySelectorAll(selector)].find((e) => !text || e.textContent.trim() === text);
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest' });
      const b = el.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }, [host, selector, text]);
    if (box) await p.mouse.click(box.x, box.y);
    await p.mouse.move(2, SITE ? 890 : 790);
    await p.waitForTimeout(900);
  };
  const dismissBanner = () => p.evaluate(() => {
    const b = document.getElementById('cf-alert')?.shadowRoot?.querySelector('button[aria-label*="ismiss"]');
    b?.click();
  });

  if (AUDIT) {
    const A = require(process.env.AUDIT_JS); const rows = [];
    await set({ theme: 'light' }); await go(); await clickIn('cf-view-switch', '.today-trigger');
    rows.push(...await A(p, 'dash'));
    await clickIn('cf-view-switch', '.dd[data-k="display"] .dd__btn'); rows.push(...await A(p, 'display')); await p.keyboard.press('Escape');
    await clickIn('cf-view-switch', '[data-study-btn]'); rows.push(...await A(p, 'study')); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await go(); await clickIn('cf-top-bar', '.settings-btn');
    for (const s of ['Appearance', 'Covers', 'Dashboard', 'Classes', 'Schedule', 'Focus']) { await clickIn('cf-settings', '.side__btn', s); rows.push(...await A(p, 'set-' + s)); }
    fs.writeFileSync(path.join(OUT, 'audit.tsv'), [...new Set(rows)].join('\n'));
    await ctx.close(); fs.rmSync(prof, { recursive: true, force: true }); console.log('audit rows', rows.length); return;
  }
  if (UI) {
    for (const theme of ['light', 'dark']) {
      await set({ theme }); await go(); await dismissBanner(); await p.waitForTimeout(400);
      await shot(`ui-${theme}-top`);
      console.log(theme, await require(process.env.GAPS)(p));
      await clickIn('cf-view-switch', '.dd[data-k="display"] .dd__btn'); await shot(`ui-${theme}-display`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      await clickIn('cf-view-switch', '.dd[data-k="filter"] .dd__btn'); await shot(`ui-${theme}-filter`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    }
    await ctx.close(); fs.rmSync(prof, { recursive: true, force: true }); console.log('ui shots'); return;
  }
  if (SITE) {
    // Same names the website already uses.
    await go(); await dismissBanner(); await p.waitForTimeout(400); await shot('dash-light');
    await set({ theme: 'dark' }); await go(); await dismissBanner(); await p.waitForTimeout(400); await shot('dash-dark');
    await clickIn('cf-top-bar', '.settings-btn'); await shot('dark-theme-0');
    await clickIn('cf-settings', '.side__btn', 'Schedule'); await shot('dark-schedule-0');
    await set({ theme: 'light' }); await go();
    await clickIn('cf-view-switch', '.tb__btn--cust');
    await p.evaluate(() => { const r = document.getElementById('cf-settings').shadowRoot; r.querySelector('.body').scrollTop = r.querySelector('.seg--stickers').closest('.group').offsetTop - 24; });
    await clickIn('cf-settings', '.seg--stickers .seg__face', 'Hearts');
    await clickIn('cf-settings', '.seg--stickers .seg__face', 'Stars');
    await shot('customize-stickers');
    await set({ theme: 'dark' }); await go();
    await clickIn('cf-view-switch', '[data-study-btn]');
    await clickIn('cf-tools', '.snd__play'); await p.waitForTimeout(1200);
    const card = await p.evaluateHandle(() => document.getElementById('cf-tools').shadowRoot.querySelector('.tools-pop'));
    await card.asElement().screenshot({ path: path.join(OUT, 'focus-running.png') });
    await ctx.close(); fs.rmSync(prof, { recursive: true, force: true });
    console.log('saved site shots to', OUT);
    return;
  }

  // 1. Dashboard, light: course covers in view
  await go();
  await dismissBanner(); await p.waitForTimeout(400);
  await shot('1-dashboard-light');

  // 2. Dashboard, dark: Your today open, deadline banner
  await set({ theme: 'dark' }); await go();
  await clickIn('cf-view-switch', '.today-trigger');
  await shot('2-dashboard-dark');

  // 3. Settings window (light)
  await set({ theme: 'light' }); await go();
  await clickIn('cf-top-bar', '.settings-btn');
  await shot('3-settings');

  // 4. Customize: covers
  await go();
  await clickIn('cf-view-switch', '.tb__btn--cust');
  await clickIn('cf-settings', '.side__btn', 'Covers');
  await shot('4-customize');

  // 5. Let's study player (dark)
  await set({ theme: 'dark' }); await go();
  await clickIn('cf-view-switch', '[data-study-btn]');
  await shot('5-lets-study');

  await ctx.close();
  fs.rmSync(prof, { recursive: true, force: true });
  // Captured at 2x for sharpness; the Chrome Web Store accepts only exactly
  // 1280x800 (or 640x400), so scale the screenshots down (macOS sips).
  for (const f of fs.readdirSync(OUT).filter((n) => /^\d-.*\.png$/.test(n))) {
    require('child_process').execFileSync('sips', ['-z', '800', '1280', `${OUT}/${f}`], { stdio: 'ignore' });
  }
  console.log('saved', fs.readdirSync(OUT).join(', '));
})();
