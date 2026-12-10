// StudyRoom: fold buttons for Canvas's own To Do and Recent Feedback.
//
// Both start open, and only fold when the person clicks the heading. The
// heading and a count stay visible while folded, so nothing is hidden
// without the person choosing it. We never edit inside Canvas's markup:
// our button lies over the heading, and folding is a data attribute on the
// section box that our CSS reads. Choices live in chrome.storage.local cfFolds.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.sideFolds) return;
  CF.sideFolds = true;
  const { h, icon } = CF;

  const SECTIONS = [
    { key: 'todo', label: 'To Do', box: '#right-side .Sidebar__TodoListContainer', head: '.todo-list-header', items: '#planner-todosidebar-item-list > li', noun: ['item', 'items'] },
    { key: 'feedback', label: 'Recent Feedback', box: '#right-side .recent_feedback', head: ':scope > .h2, :scope > h2', items: 'li.event', noun: ['update', 'updates'] },
  ];
  let folded = {};
  let raf = 0;

  async function load() {
    if (!CF.alive()) return;
    const { cfFolds } = await chrome.storage.local.get('cfFolds').catch(() => ({}));
    folded = cfFolds || {};
  }
  function save() { if (CF.alive()) chrome.storage.local.set({ cfFolds: folded }).catch(() => {}); }

  function ensure() {
    raf = 0;
    const on = CF.active && ['dashboard', 'course'].includes(CF.page);
    for (const s of SECTIONS) {
      const box = document.querySelector(s.box);
      if (!box) continue;
      let btn = box.querySelector(':scope > .cf-fold-btn');
      if (!on) { btn?.remove(); box.removeAttribute('data-cf-fold'); continue; }
      const head = box.querySelector(s.head);
      if (!head) continue;
      const closed = !!folded[s.key];
      const n = box.querySelectorAll(s.items).length;
      if (!btn) {
        btn = h('button', { type: 'button', class: 'cf-fold-btn', 'data-cf': '',
          onclick: () => {
            folded[s.key] = !folded[s.key]; save(); ensure();
          } },
          h('span', { class: 'cf-fold-btn__count' }), h('span', { class: 'cf-fold-btn__chev', 'aria-hidden': 'true' }, icon('down', 15)));
        box.append(btn);
      }
      box.setAttribute('data-cf-fold', closed ? 'closed' : 'open');
      // Cover exactly the heading row.
      const top = box.getBoundingClientRect().top;
      const hr = head.getBoundingClientRect();
      // Same space above and below the heading, so the count lines up with it.
      if (hr.height) btn.style.height = `${Math.round((hr.top - top) * 2 + hr.height)}px`;
      const count = btn.querySelector('.cf-fold-btn__count');
      // Canvas's sidebar lists are short previews, so the count reads "7+".
      count.textContent = `${n}+`;
      count.hidden = !n;
      btn.setAttribute('aria-expanded', String(!closed));
      btn.setAttribute('aria-label', `${s.label}, ${n} ${s.noun[n === 1 ? 0 : 1]} shown, there may be more. ${closed ? 'Show' : 'Fold'} the list`);
      btn.title = closed ? `Show ${s.label}` : `Fold ${s.label}`;
    }
  }
  const queue = () => { if (!raf) raf = requestAnimationFrame(ensure); };

  // Canvas builds the right column (and To Do inside it) after the page loads,
  // sometimes after we start. Watch the page body, but only react to changes
  // inside #right-side (or to #right-side itself arriving).
  let mo = null;
  const relevant = (r) => {
    const t = r.target;
    if (t.closest?.('.cf-fold-btn')) return false;
    if (t.closest?.('#right-side')) return true;
    return [...r.addedNodes].some((n) => n.nodeType === 1 && (n.id === 'right-side' || n.querySelector?.('#right-side')));
  };
  function watch() {
    if (mo || !document.body) return;
    mo = new MutationObserver((recs) => { if (recs.some(relevant)) queue(); });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  CF.on('apply', () => { watch(); queue(); });
  CF.on('route', () => { mo?.disconnect(); mo = null; watch(); queue(); });
  CF.on('teardown', () => {
    mo?.disconnect(); mo = null;
    document.querySelectorAll('.cf-fold-btn').forEach((b) => b.remove());
    document.querySelectorAll('[data-cf-fold]').forEach((b) => b.removeAttribute('data-cf-fold'));
  });
  addEventListener('resize', queue, { passive: true });
  // The Widgets dialog can change "start folded".
  chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.cfFolds && CF.alive()) { folded = ch.cfFolds.newValue || {}; queue(); } });
  load().then(() => { watch(); queue(); });
})();
