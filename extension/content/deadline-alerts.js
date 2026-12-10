// StudyRoom: deadline reminders. A banner at the top of the page for work
// that is overdue or due within 3 days (from the same list as Up next).
// Red when it's overdue or due within 24 hours, amber for 1–3 days.
//
//   Already done          stop reminding (nothing changes in Canvas)
//   Remind me later  ▾    in 1 hour / in 3 hours / tomorrow morning
//   Don't remind me again
//   Dismiss (×)           hide it until Canvas is opened again (this tab session)
//
// The banner only adds itself above the page; it never covers or hides
// Canvas content. Choices live in chrome.storage.local cfAlerts:
// { done: {id: ts}, mute: {id: ts}, snooze: {id: until} }.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.deadlineAlerts) return;
  CF.deadlineAlerts = true;

  const { h, icon } = CF;
  const HOUR = 3600e3;
  const DAY = 24 * HOUR;
  const WINDOW = 3 * DAY;      // remind when due within this
  const URGENT = DAY;          // red from here on
  const LATE = 3 * DAY;        // and keep reminding this long after

  let state = { done: {}, mute: {}, snooze: {} };
  let idx = 0;                 // which reminder is showing (when there are several)
  let confirm = null;          // { text, undo } shown briefly after a choice
  let confirmT = 0;
  let menuOpen = false;

  async function loadState() {
    if (!CF.alive()) return;
    const { cfAlerts } = await chrome.storage.local.get('cfAlerts').catch(() => ({}));
    state = { done: {}, mute: {}, snooze: {}, ...(cfAlerts || {}) };
  }
  function saveState() {
    // Forget choices about things that are long past.
    const old = Date.now() - 30 * DAY;
    for (const k of ['done', 'mute']) for (const [id, t] of Object.entries(state[k])) if (t < old) delete state[k][id];
    for (const [id, t] of Object.entries(state.snooze)) if (t < Date.now()) delete state.snooze[id];
    if (CF.alive()) chrome.storage.local.set({ cfAlerts: state }).catch(() => {});
  }

  function due() {
    const now = Date.now();
    const demo = sample ? [{ id: SAMPLE_ID, title: 'Sample reminder: Reading response 7', due: new Date(now + 2 * HOUR + 15 * 60e3), course: 'Preview', courseId: '', url: '' }] : [];
    const items = CF.deadlines?.items;
    if (!items) return demo;
    return demo.concat(items.filter((it) => {
      const ms = it.due - now;
      return ms < WINDOW && ms > -LATE
        && !state.done[it.id] && !state.mute[it.id] && !(state.snooze[it.id] > now) && !dismissed().includes(it.id);
    }));
  }

  // Dismiss: only for this tab session, so it comes back next time.
  const DISMISS = 'cfAlertDismissed';
  const dismissed = () => { try { return JSON.parse(sessionStorage.getItem(DISMISS) || '[]'); } catch { return []; } };
  function dismiss(it) {
    if (it.id === SAMPLE_ID) { sample = false; render(); return; }
    try { sessionStorage.setItem(DISMISS, JSON.stringify([...dismissed(), it.id])); } catch { /* blocked */ }
    render();
  }

  const tomorrowMorning = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); };
  const LATER = [
    ['In 1 hour', () => Date.now() + HOUR],
    ['In 3 hours', () => Date.now() + 3 * HOUR],
    ['Tomorrow morning', tomorrowMorning],
  ];

  function act(it, kind, until) {
    if (it.id === SAMPLE_ID) {
      sample = false;
      showConfirm(kind === 'snooze' ? 'That’s how Remind me later works. This was only a preview.' : 'That’s how it works. This was only a preview, nothing was saved.', () => { sample = true; });
      return;
    }
    const prev = JSON.parse(JSON.stringify(state));
    if (kind === 'done') state.done[it.id] = Date.now();
    if (kind === 'mute') state.mute[it.id] = Date.now();
    if (kind === 'snooze') state.snooze[it.id] = until;
    saveState();
    const short = it.title.length > 48 ? `${it.title.slice(0, 46)}…` : it.title;
    const text = kind === 'done' ? `Marked “${short}” as done.`
      : kind === 'mute' ? `You won’t be reminded about “${short}” again.`
      : `Okay, we’ll remind you ${new Date(until).toDateString() === new Date().toDateString() ? 'at' : 'tomorrow at'} ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(until)}.`;
    showConfirm(text, () => { state = prev; saveState(); });
  }

  function showConfirm(text, undo) {
    confirm = { text, undo };
    clearTimeout(confirmT);
    confirmT = setTimeout(() => { confirm = null; render(); }, 6000);
    render();
    requestAnimationFrame(() => host()?.shadowRoot?.querySelector('.alert__undo')?.focus());
  }

  const host = () => document.getElementById('cf-alert');

  // Dashboard: under the toolbar, above the "Add your class times" strip.
  // Other pages: the top of the page content.
  function place(el) {
    const layout = CF.page === 'dashboard' && document.querySelector('.ic-Dashboard-header__layout');
    if (layout) { layout.after(el); return; }
    const content = document.getElementById('content');
    if (content) content.prepend(el); else (document.getElementById('main') || document.body).prepend(el);
  }
  function keepPlace(el) {
    const layout = CF.page === 'dashboard' && document.querySelector('.ic-Dashboard-header__layout');
    if (layout) { if (layout.nextElementSibling !== el) layout.after(el); return; }
    if (el.parentElement?.id === 'content' && el.parentElement.firstElementChild !== el) el.parentElement.prepend(el);
  }

  // A sample reminder, so people can see the banner before anything is due.
  let sample = false;
  const SAMPLE_ID = 'cf-sample';
  CF.previewAlert = () => { sample = true; idx = 0; confirm = null; render(); host()?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

  function render() {
    if (!CF.active || (CF.settings.deadlineBanner === false && !sample)) { host()?.remove(); return; }
    if (menuOpen) return;  // don't redraw under an open menu
    const list = due();
    if (!list.length && !confirm) { host()?.remove(); return; }
    const { root } = CF.mountHost('cf-alert', ['styles/widgets.css', 'styles/alerts.css'], place);
    document.getElementById('cf-get-started')?.remove();
    // Canvas may re-render around it; keep the banner in its place.
    keepPlace(host());

    let box = root.querySelector('.alert');
    if (!box) { box = h('section', { class: 'alert', role: 'region', 'aria-label': 'Deadline reminder' }); root.append(box); }

    if (confirm) {
      box.className = 'alert alert--confirm';
      box.replaceChildren(
        h('span', { class: 'alert__icon', 'aria-hidden': 'true' }, icon('check', 16)),
        h('p', { class: 'alert__msg', role: 'status', text: confirm.text }),
        h('div', { class: 'alert__actions' },
          h('button', { type: 'button', class: 'abtn abtn--ghost alert__undo', onclick: () => { const u = confirm.undo; confirm = null; clearTimeout(confirmT); u(); render(); } }, 'Undo'),
          h('button', { type: 'button', class: 'abtn abtn--icon', 'aria-label': 'Close', title: 'Close', onclick: () => { confirm = null; clearTimeout(confirmT); render(); } }, icon('close', 14))));
      return;
    }

    idx = Math.min(idx, list.length - 1);
    const it = list[idx];
    const ms = it.due - Date.now();
    const late = ms < 0;
    const urgent = !late && ms < URGENT;
    const fmt = CF.deadlines;
    const course = it.course ? (CF.displayName?.(it.courseId, null) || it.course) : '';
    box.className = `alert ${late || urgent ? 'alert--late' : 'alert--soon'}`;

    const laterBtn = h('button', { type: 'button', class: 'abtn', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': 'cf-alert-later' },
      icon('clock', 14), h('span', { text: 'Remind me later' }), icon('down', 13));
    const menu = h('div', { class: 'later', id: 'cf-alert-later', role: 'menu', 'aria-label': 'Remind me later', hidden: true },
      LATER.map(([label, at]) => h('button', { type: 'button', role: 'menuitem', class: 'later__item', tabindex: '-1',
        onclick: () => { closeMenu(); act(it, 'snooze', at()); } }, label)));
    const items = () => [...menu.querySelectorAll('.later__item')];
    const onDoc = (e) => { if (!e.composedPath().includes(laterWrap)) closeMenu(); };
    function openMenu() {
      menuOpen = true; menu.hidden = false; laterBtn.setAttribute('aria-expanded', 'true');
      items()[0]?.focus();
      setTimeout(() => document.addEventListener('pointerdown', onDoc, true));
    }
    function closeMenu(focusBtn) {
      menuOpen = false; menu.hidden = true; laterBtn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onDoc, true);
      if (focusBtn) laterBtn.focus();
    }
    laterBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
    menu.addEventListener('keydown', (e) => {
      const its = items(); const i = its.indexOf(e.target);
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); }
      else if (e.key === 'Tab') closeMenu();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); its[(i + (e.key === 'ArrowDown' ? 1 : -1) + its.length) % its.length].focus(); }
    });
    const laterWrap = h('div', { class: 'later-wrap' }, laterBtn, menu);

    const title = it.url && it.url !== '#'
      ? h('a', { class: 'alert__title', href: it.url, text: it.title })
      : h('span', { class: 'alert__title', text: it.title });

    box.replaceChildren(
      h('span', { class: 'alert__icon', 'aria-hidden': 'true' }, icon(late || urgent ? 'alert' : 'clock', 16)),
      h('div', { class: 'alert__body' },
        h('p', { class: 'alert__meta' },
          h('span', { class: 'alert__chip', text: fmt.countdown(ms) }),
          course ? h('span', { class: 'alert__course', text: course }) : null,
          h('span', { class: 'alert__when', text: `Due ${fmt.when(it.due)}` })),
        title),
      h('div', { class: 'alert__actions' },
        h('button', { type: 'button', class: 'abtn abtn--primary', title: 'Stops this reminder. It doesn’t submit or change anything in Canvas.',
          onclick: () => act(it, 'done') }, icon('check', 14), h('span', { text: 'Already done' })),
        laterWrap,
        h('button', { type: 'button', class: 'abtn abtn--ghost', onclick: () => act(it, 'mute') }, 'Don’t remind me again')),
      list.length > 1
        ? h('div', { class: 'alert__pager', role: 'group', 'aria-label': 'More reminders' },
          h('button', { type: 'button', class: 'abtn abtn--icon', 'aria-label': 'Previous reminder', disabled: idx === 0, onclick: () => { idx--; render(); } }, icon('chevron', 14)),
          h('span', { class: 'alert__count', text: `${idx + 1} of ${list.length}` }),
          h('button', { type: 'button', class: 'abtn abtn--icon abtn--next', 'aria-label': 'Next reminder', disabled: idx === list.length - 1, onclick: () => { idx++; render(); } }, icon('chevron', 14)))
        : '',
      h('button', { type: 'button', class: 'abtn abtn--icon alert__dismiss', 'aria-label': 'Dismiss this reminder for now', title: 'Dismiss for now',
        onclick: () => dismiss(it) }, icon('close', 14)));
  }

  CF.renderAlerts = render;
  CF.on('apply', render);
  CF.on('route', render);
  CF.on('teardown', () => { host()?.remove(); confirm = null; menuOpen = false; });
  setInterval(() => { if (CF.alive() && CF.active) render(); }, 60e3);
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch.cfAlerts && CF.alive()) { state = { done: {}, mute: {}, snooze: {}, ...(ch.cfAlerts.newValue || {}) }; render(); }
  });
  loadState().then(render);
})();
