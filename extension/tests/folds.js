const { chromium } = require('playwright');
const src = require('fs').readFileSync(__dirname + '/bg.js', 'utf8');
const SIDE = `<div class="Sidebar__TodoListContainer"><div><h2 class="todo-list-header">To Do<span></span></h2><ul id="planner-todosidebar-item-list"><li><div class="ToDoSidebarItem">Exit Survey<br>Mar 12</div></li><li><div class="ToDoSidebarItem">Portfolio<br>Mar 12</div></li></ul><div><button>Show All</button></div></div></div>
<div class="events_list recent_feedback"><div class="h2 shared-space"><h2>Recent Feedback</h2></div><ul class="right-side-list events"><li class="event"><a href="#">Reading response 6<div class="event-details">10 out of 10</div></a></li></ul></div>`;
const PAGE = eval(src.match(/const PAGE = (`[\s\S]*?`);/)[1]).replace(/<a id="skip_navigation_link"[^>]*>Skip<\/a>/, '').replace(/<aside id="right-side">[\s\S]*?<\/aside>/, `<aside id="right-side">${SIDE}</aside>`);
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof7', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof7', { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const errs = []; ctx.on('weberror', (e) => errs.push(e.error().message));
  await ctx.route('https://test.instructure.com/**', (r) => { const u = new URL(r.request().url()); return u.pathname.startsWith('/api/') ? r.fulfill({ contentType: 'application/json', body: 'while(1);[]' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ cfSettings: { tourDone: true } }));
  const p = await ctx.newPage(); await p.goto('https://test.instructure.com/'); await p.waitForTimeout(1800);
  const st = () => p.evaluate(() => [...document.querySelectorAll('.cf-fold-btn')].map((b) => [b.parentElement.className.split(' ')[0], b.getAttribute('aria-expanded'), b.getAttribute('aria-label'), b.offsetHeight, b.parentElement.querySelector('ul').offsetHeight > 0, b.querySelector('.cf-fold-btn__count').textContent]));
  console.log('start', JSON.stringify(await st()));
  await p.screenshot({ path: __dirname + '/shots/folds-open.png', clip: { x: 1100, y: 60, width: 340, height: 600 } });
  await p.evaluate(() => document.querySelectorAll('.cf-fold-btn').forEach((b) => b.click())); await p.waitForTimeout(400);
  console.log('folded', JSON.stringify(await st()));
  await p.screenshot({ path: __dirname + '/shots/folds-closed.png', clip: { x: 1100, y: 60, width: 340, height: 600 } });
  await p.reload(); await p.waitForTimeout(1800);
  console.log('after reload', JSON.stringify((await st()).map((x) => x[1])));
  console.log('errors', errs.length, errs);
  await ctx.close();
})();
