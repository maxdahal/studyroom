// StudyRoom: the Widgets dialog (top bar → Widgets).
//
// One place to choose what the dashboard shows, in Flow's design:
//
//   Your Canvas dashboard   Canvas's own widgets (its new dashboard view).
//                           Switch on/off, then "Save to Canvas". We don't call
//                           Canvas's API: we press Canvas's own Customize,
//                           remove and add buttons, then its Save, exactly as a
//                           person would, so Canvas stores the layout itself.
//   Flow's panel            Our own boxes (Up next, Calendar) can be removed.
//                           Canvas's To Do and Recent Feedback are Canvas's, so
//                           they can't be removed here, only start folded.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.widgetsDialog) return;
  const { h, icon } = CF;

  // Canvas's widget catalogue (its "Add widget" picker), id → text.
  const CANVAS = [
    ['course_work_combined', 'Course work', 'Assignments and work statistics in one view.', 'file'],
    ['course_grades', 'Course grades', 'Your grades across all courses.', 'grades'],
    ['announcements', 'Announcements', 'The latest announcements from your courses.', 'info'],
    ['people', 'People', 'Your instructors and teaching assistants.', 'users'],
    ['todo_list', 'To-do list', 'Planner items and upcoming tasks.', 'check'],
    ['recent_grades', 'Recent grades & feedback', 'Recently graded work and comments.', 'chat'],
    ['progress_overview', 'Progress overview', 'Module and assignment progress per course.', 'sliders'],
    ['inbox', 'Inbox', 'Recent messages from your Canvas inbox.', 'inbox'],
  ];
  const FLOW = [
    ['upnext', 'Up next', 'Your deadlines: due in 24 hours, this week, later.', 'clock'],
    ['calendar', 'Calendar', 'A small month view with what’s coming up.', 'calendar'],
  ];
  const SIDE = [
    ['todo', 'To Do', 'Canvas’s own list. Always shown; you can start it folded.', 'check'],
    ['feedback', 'Recent Feedback', 'Canvas’s own list. Always shown; you can start it folded.', 'chat'],
  ];
  const OPEN_FLAG = 'cfOpenWidgets';

  const q = (id) => document.querySelector(`[data-testid="${id}"]`);
  const slug = (id) => `${id.replace(/_/g, '-')}-widget`;
  const idOf = (testid) => testid.replace(/^widget-container-/, '').replace(/-widget$/, '').replace(/-/g, '_');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, ms = 8000) {
    const end = Date.now() + ms;
    while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(80); }
    throw new Error('Canvas didn’t respond in time');
  }
  const canvasAdded = () => new Set([...document.querySelectorAll('[data-testid^="widget-container-"]')].map((e) => idOf(e.dataset.testid)));

  // Drive Canvas's own Customize mode. Everything is a click on a Canvas
  // button; if anything goes wrong we press Canvas's Cancel.
  async function applyToCanvas(add, remove) {
    const start = q('customize-dashboard-button');
    if (!start) throw new Error('Canvas’s Customize button isn’t on this page');
    start.click();
    await until(() => q('save-customize-button'));
    try {
      for (const id of remove) {
        const btn = q(`${slug(id)}-remove-button`);
        if (!btn) continue;
        btn.click();
        // Canvas may ask to confirm.
        await sleep(150);
        const confirm = [...document.querySelectorAll('[role="dialog"] button')].find((b) => /^(remove|delete|confirm|yes)/i.test(b.textContent.trim()));
        confirm?.click();
        await until(() => !q(`widget-container-${slug(id)}`));
      }
      for (const id of add) {
        // Into the shorter column, at the end.
        const cols = [...document.querySelectorAll('[data-testid^="widget-column-"]')];
        const shortest = cols.sort((a, b) => a.querySelectorAll('[data-testid^="widget-container-"]').length - b.querySelectorAll('[data-testid^="widget-container-"]').length)[0];
        const n = shortest?.dataset.testid.replace('widget-column-', '') || '1';
        const slots = [...document.querySelectorAll(`[data-testid^="add-widget-placeholder-${n}-"]`)];
        (slots.pop() || q('add-widget-placeholder-1-1'))?.click();
        const modal = await until(() => q('add-widget-modal'));
        const addBtn = await until(() => modal.querySelector(`[data-testid="widget-card-${id}"] [data-testid="add-widget-button"]`));
        if (addBtn.disabled) { modal.querySelector('[data-testid="close-button"]')?.click(); continue; }
        addBtn.click();
        await until(() => q(`widget-container-${slug(id)}`));
        if (q('add-widget-modal')) { q('add-widget-modal').querySelector('[data-testid="close-button"]')?.click(); await sleep(150); }
      }
      q('save-customize-button').click();
      await until(() => q('customize-dashboard-button'));
    } catch (e) {
      q('add-widget-modal')?.querySelector('[data-testid="close-button"]')?.click();
      await sleep(150);
      q('cancel-customize-button')?.click();
      throw e;
    }
  }

  // ---------- the dialog ----------
  let dlg = null;
  let want = null;          // Canvas widgets the person wants on
  let folds = {};

  async function loadFolds() {
    if (!CF.alive()) return;
    const { cfFolds } = await chrome.storage.local.get('cfFolds').catch(() => ({}));
    folds = cfFolds || {};
  }

  function sw(checked, label, onchange, disabled) {
    const b = CF.onoff({ checked, label, disabled });
    b.addEventListener('click', () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); onchange(v); });
    return b;
  }
  const tile = (ic, title, desc, control, note) => h('li', { class: 'wd__item' },
    h('span', { class: 'wd__icon', 'aria-hidden': 'true' }, icon(ic, 16)),
    h('span', { class: 'wd__text' }, h('span', { class: 'wd__title', text: title }), h('span', { class: 'wd__desc', text: desc }), note ? h('span', { class: 'wd__note', text: note }) : null),
    control);

  function build() {
    const view = CF.widgetDash?.view() || 'none';
    const have = view === 'widgets' ? canvasAdded() : new Set();
    want = new Set(have);
    const status = h('p', { class: 'wd__status', role: 'status' });
    const saveBtn = h('button', { type: 'button', class: 'btn btn--primary', disabled: true }, icon('check', 14), h('span', { text: 'Save to Canvas' }));
    const dirty = () => {
      const add = [...want].filter((x) => !have.has(x));
      const rem = [...have].filter((x) => !want.has(x));
      saveBtn.disabled = !(add.length || rem.length);
      status.textContent = saveBtn.disabled ? '' : [add.length ? `${add.length} to add` : '', rem.length ? `${rem.length} to remove` : ''].filter(Boolean).join(' · ');
      return { add, rem };
    };
    saveBtn.addEventListener('click', async () => {
      const { add, rem } = dirty();
      saveBtn.disabled = true; status.textContent = 'Saving to Canvas…';
      dlg.close();
      try {
        await applyToCanvas(add, rem);
        CF.notify?.(`Dashboard saved: ${[add.length ? `${add.length} added` : '', rem.length ? `${rem.length} removed` : ''].filter(Boolean).join(', ')}.`, { tone: 'success' });
      } catch (e) {
        CF.notify?.(`Couldn’t save to Canvas (${e.message}). Nothing was changed.`, { tone: 'error' });
      }
    });

    // Canvas's widgets: a warning zone. They only exist on Canvas's own new
    // dashboard, which replaces Flow's whole dashboard while it's on.
    const BACK = 'To come back, press “Back to StudyRoom” in the banner at the top of the page, or Canvas’s own “Switch to old dashboard view” button.';
    let canvasPart;
    if (view === 'widgets') {
      canvasPart = [
        h('p', { class: 'wd__warn-text', text: `You’re on Canvas’s new dashboard. StudyRoom’s panel, course covers and toolbar don’t show here. ${BACK}` }),
        h('button', { type: 'button', class: 'btn btn--primary wd__back', onclick: () => { dlg.close(); CF.widgetDash?.back(); } },
          icon('home', 14), h('span', { text: 'Back to StudyRoom' })),
        h('ul', { class: 'wd__list' }, CANVAS.map(([id, title, desc, ic]) => tile(ic, title, desc,
          sw(have.has(id), `${title} on your Canvas dashboard`, (on) => { if (on) want.add(id); else want.delete(id); dirty(); })))),
        h('div', { class: 'wd__foot' }, status, saveBtn),
      ];
    } else if (view === 'classic') {
      const go = h('button', { type: 'button', class: 'btn wd__danger' }, h('span', { text: 'Switch to Canvas’s new dashboard…' }));
      const confirm = h('div', { class: 'wd__confirm', hidden: true },
        h('p', { text: 'Sure? Your dashboard will change to Canvas’s design until you switch back.' }),
        h('div', { class: 'wd__confirm-actions' },
          h('button', { type: 'button', class: 'btn', onclick: () => { confirm.hidden = true; go.hidden = false; go.focus(); } }, 'Keep StudyRoom'),
          h('button', { type: 'button', class: 'btn wd__danger wd__danger--solid', onclick: () => { try { sessionStorage.setItem(OPEN_FLAG, String(Date.now())); } catch {} dlg.close(); q('switch-to-new-dashboard-button')?.click(); } }, 'Switch anyway')));
      go.addEventListener('click', () => { go.hidden = true; confirm.hidden = false; confirm.querySelector('.btn')?.focus(); });
      canvasPart = [
        h('p', { class: 'wd__warn-text', text: `Canvas’s widgets (Course work, Announcements, People and more) only work on Canvas’s new dashboard. Switching replaces this dashboard: StudyRoom’s panel, course covers and toolbar won’t show there. ${BACK}` }),
        go, confirm,
      ];
    } else {
      canvasPart = h('p', { class: 'wd__warn-text', text: 'Canvas’s widgets aren’t available here. They show on the Dashboard when your school turns on Canvas’s new dashboard.' });
    }

    const pw = CF.settings.panelWidgets || {};
    const panelNote = view === 'widgets' ? 'Shown on StudyRoom’s dashboard (the classic view).' : '';
    const flowPart = h('ul', { class: 'wd__list' },
      FLOW.map(([id, title, desc, ic]) => tile(ic, title, desc,
        sw(pw[id] !== false, `${title} in StudyRoom’s panel`, (on) => {
          CF.save({ panelWidgets: { ...(CF.settings.panelWidgets || {}), [id]: on } });
        }), panelNote)),
      SIDE.map(([id, title, desc, ic]) => tile(ic, title, desc,
        h('label', { class: 'wd__fold' }, h('span', { text: 'Start folded' }),
          sw(!!folds[id], `Start ${title} folded`, (on) => {
            folds = { ...folds, [id]: on };
            if (CF.alive()) chrome.storage.local.set({ cfFolds: folds }).catch(() => {});
          })), panelNote)));

    const body = h('div', { class: 'wd' },
      h('header', { class: 'wd__head' },
        h('div', {}, h('h2', { class: 'wd__h', id: 'cf-wd-title', text: 'Widgets' })),
        h('button', { type: 'button', class: 'close', 'aria-label': 'Close', onclick: () => dlg.close() }, icon('close', 15))),
      h('section', { class: 'wd__group wd__zone', 'aria-labelledby': 'cf-wd-canvas' },
        h('div', { class: 'wd__ghead' },
          h('h3', { id: 'cf-wd-canvas' }, icon('alert', 15), h('span', { text: 'Canvas’s new dashboard' })),
          h('span', { class: 'wd__chip wd__chip--warn', text: 'Changes your whole dashboard' })),
        canvasPart),
      h('section', { class: 'wd__group', 'aria-labelledby': 'cf-wd-flow' },
        h('div', { class: 'wd__ghead' }, h('h3', { id: 'cf-wd-flow', text: 'Your panel' }),
          h('span', { class: 'wd__chip', text: 'Safe to change' })),
        flowPart));
    return body;
  }

  async function open() {
    if (!CF.active || !document.body) return;
    await loadFolds();
    const { root } = CF.mountHost('cf-widgets', ['styles/drawer.css', 'styles/controls.css', 'styles/widgets-dialog.css'], (el) => document.body.append(el));
    dlg?.remove();
    dlg = h('dialog', { class: 'wd-dlg', 'aria-labelledby': 'cf-wd-title', tabindex: '-1' }, build());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { document.getElementById('cf-top-bar')?.shadowRoot?.querySelector('[data-widgets-btn]')?.focus(); });
    root.append(dlg);
    dlg.showModal();
    dlg.focus(); // start on the dialog, not with a ring on Close
  }

  CF.widgetsDialog = { open, applyToCanvas, CANVAS };

  // After switching views from the dialog, open it again on the new view.
  const reopen = () => {
    let at = 0; try { at = Number(sessionStorage.getItem(OPEN_FLAG)) || 0; } catch {}
    if (at && Date.now() - at < 60e3 && CF.widgetDash?.view() === 'widgets') { try { sessionStorage.removeItem(OPEN_FLAG); } catch {} open(); }
  };
  CF.on('apply', () => setTimeout(reopen, 400));
  const mo = new MutationObserver(() => { if (q('widget-columns')) reopen(); });
  if (document.body) mo.observe(document.body, { childList: true, subtree: true }); else addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true }), { once: true });
  setTimeout(() => mo.disconnect(), 30e3);
  CF.on('teardown', () => { dlg?.close(); document.getElementById('cf-widgets')?.remove(); });
})();
