// StudyRoom: course sub-navigation (/courses/:id/...).
//
// Restyles Canvas's course menu (#section-tabs) without adding headings
// or reordering: students see the items their course lists, as listed.
//
// Above the menu: [ ⌘K  Search course materials… ], a client-side search over
// the course's modules, assignments, pages and discussions (fetched once, on
// first use, from the Canvas API with the student's own session).

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.courseNavCleaner) return;
  CF.courseNavCleaner = true;

  const { h, icon } = CF;

  const courseId = () => location.pathname.match(/^\/courses\/(\d+)/)?.[1] || null;

  /* ---------- Section headers ---------- */

  // The menu shows exactly what Canvas lists, in the instructor's order.
  // Older versions slotted header <li>s in; clear any left behind.
  function renderSections() {
    for (const li of document.querySelectorAll('#section-tabs > li.cf-sect')) li.remove();
  }

  /* ---------- Course header: "INLS 778.001" / "Fall 2026 · Dr. Rawson" ---------- */

  function renderHead() {
    const tabs = document.getElementById('section-tabs');
    const id = courseId();
    const old = document.getElementById('cf-course-head');
    if ((CF.page !== 'course' && CF.page !== 'grades') || !tabs || !id) { old?.remove(); return; }
    const info = CF.courseById?.(id);
    const crumb = [...document.querySelectorAll('#breadcrumbs li a')].find((a) => new RegExp(`/courses/${id}/?$`).test(a.getAttribute('href') || ''));
    const code = (info?.code || crumb?.textContent.trim() || '').replace(/^([A-Z]{2,5})\s?(\d{2,4})/, '$1 $2').replace(/[.\s](FA|SP|SU|SS|WI)\d{2}$/i, '');
    const term = info?.term && info.term !== 'Default Term' ? info.term : document.getElementById('section-tabs-header-subtitle')?.textContent.trim() || '';
    const meta = [document.getElementById('section-tabs-header-subtitle') ? '' : term, info?.teacher].filter(Boolean).join(' · ');
    if (!code && !meta) { old?.remove(); return; }
    const sig = `${code}|${meta}`;
    if (old?.dataset.sig === sig && old.isConnected) return;
    const head = h('div', { id: 'cf-course-head', 'data-cf': '', 'data-sig': sig, class: 'cf-course-head' },
      code ? h('div', { class: 'cf-course-head__code', text: code, title: info?.name || code }) : null,
      meta ? h('div', { class: 'cf-course-head__meta', text: meta }) : null);
    const search = document.getElementById('cf-course-search');
    if (old) old.replaceWith(head); else (search || tabs).before(head);
  }

  /* ---------- Search ---------- */

  let index = null;
  let indexFor = null;
  let indexing = null;

  async function buildIndex(id) {
    if (indexFor === id && index) return index;
    if (indexing) return indexing;
    indexing = (async () => {
      const safe = (p) => CF.api(p, { pages: 4 }).catch(() => []);
      const [modules, assignments, pages, discussions] = await Promise.all([
        safe(`/api/v1/courses/${id}/modules?include[]=items&per_page=50`),
        safe(`/api/v1/courses/${id}/assignments?per_page=100&order_by=due_at`),
        safe(`/api/v1/courses/${id}/pages?per_page=100&sort=title`),
        safe(`/api/v1/courses/${id}/discussion_topics?per_page=100`),
      ]);
      const seen = new Set();
      const out = [];
      const add = (title, url, kind, where) => {
        if (!title || !url || seen.has(url)) return;
        seen.add(url);
        out.push({ title, url, kind, where, key: `${title} ${where || ''}`.toLowerCase() });
      };
      // Course menu entries first, so "grades" or "people" jump straight there.
      for (const a of document.querySelectorAll('#section-tabs > li:not([data-cf]) > a')) add(a.textContent.trim(), a.getAttribute('href'), 'Menu', '');
      for (const m of modules) for (const it of m.items || []) {
        if (it.type === 'SubHeader') continue;
        add(it.title, it.html_url, kindOf(it.type), m.name);
      }
      for (const a of assignments) add(a.name, a.html_url, a.is_quiz_assignment ? 'Quiz' : 'Assignment', '');
      for (const p of pages) add(p.title, p.html_url, 'Page', '');
      for (const d of discussions) add(d.title, d.html_url, 'Discussion', '');
      index = out;
      indexFor = id;
      indexing = null;
      return out;
    })();
    return indexing;
  }

  function kindOf(type) {
    return { Assignment: 'Assignment', Quiz: 'Quiz', Discussion: 'Discussion', Page: 'Page', File: 'File', ExternalUrl: 'Link', ExternalTool: 'Tool' }[type] || 'Item';
  }
  const KIND_ICON = { Menu: 'home', Assignment: 'file', Quiz: 'quiz', Discussion: 'chat', Page: 'book', File: 'file', Link: 'link', Tool: 'tool', Item: 'file' };

  function search(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length || !index) return [];
    return index
      .filter((it) => terms.every((t) => it.key.includes(t)))
      .map((it) => ({ it, score: (it.title.toLowerCase().startsWith(terms[0]) ? 0 : 1) + (it.kind === 'Menu' ? -0.5 : 0) }))
      .sort((a, b) => a.score - b.score || a.it.title.localeCompare(b.it.title))
      .slice(0, 8)
      .map((x) => x.it);
  }

  const ui = {};

  function renderSearch() {
    const tabs = document.getElementById('section-tabs');
    const id = courseId();
    if ((CF.page !== 'course' && CF.page !== 'grades') || !tabs || !id) { document.getElementById('cf-course-search')?.remove(); return; }
    const { host, root, fresh } = CF.mountHost('cf-course-search', 'styles/widgets.css', (el) => tabs.before(el));
    if (!fresh && ui.root === root) return;

    const input = h('input', { class: 'cs__input', type: 'search', placeholder: 'Search', 'aria-label': 'Search course materials',
      role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'cf-cs-list', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
    const kbd = h('kbd', { class: 'cs__kbd', 'aria-hidden': 'true', text: CF.isMac ? '⌘K' : 'Ctrl K' });
    const list = h('ul', { class: 'cs__list', id: 'cf-cs-list', role: 'listbox', 'aria-label': 'Results', hidden: true });
    const status = h('p', { class: 'cs__status', role: 'status' });
    const box = h('div', { class: 'cs' }, h('label', { class: 'cs__field' }, icon('search', 14), input, kbd), list, status);
    root.append(box);
    Object.assign(ui, { host, root, input, list, status, sel: -1, results: [] });

    input.addEventListener('focus', async () => {
      if (!index || indexFor !== id) { status.textContent = 'Loading course materials…'; await buildIndex(id); status.textContent = ''; update(); }
    });
    input.addEventListener('input', update);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!ui.results.length) return;
        ui.sel = (ui.sel + (e.key === 'ArrowDown' ? 1 : -1) + ui.results.length) % ui.results.length;
        paint();
      } else if (e.key === 'Enter') {
        const pick = ui.results[Math.max(0, ui.sel)];
        if (pick) { e.preventDefault(); location.assign(pick.url); }
      } else if (e.key === 'Escape') {
        if (input.value) { input.value = ''; update(); } else input.blur();
      }
    });
    input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); }, 150));
  }

  function update() {
    const q = ui.input.value.trim();
    ui.results = search(q);
    ui.sel = ui.results.length ? 0 : -1;
    paint();
    ui.status.textContent = q && index && !ui.results.length ? 'No matches in this course.' : '';
  }

  function paint() {
    const { list, results, input } = ui;
    list.replaceChildren(...results.map((it, i) => h('li', { role: 'option', id: `cf-cs-${i}`, class: 'cs__opt', 'aria-selected': String(i === ui.sel) },
      h('a', { class: 'cs__link', href: it.url, tabindex: '-1' },
        icon(KIND_ICON[it.kind] || 'file', 14),
        h('span', { class: 'cs__title', text: it.title }),
        h('span', { class: 'cs__kind', text: it.kind })))));
    list.hidden = !results.length;
    input.setAttribute('aria-expanded', String(!!results.length));
    if (ui.sel >= 0) input.setAttribute('aria-activedescendant', `cf-cs-${ui.sel}`); else input.removeAttribute('aria-activedescendant');
  }

  // ⌘K / Ctrl+K focuses course search on course pages.
  window.addEventListener('keydown', (e) => {
    if (!CF.active || e.altKey || e.shiftKey || !(e.metaKey || e.ctrlKey) || e.code !== 'KeyK') return;
    if (!ui.input?.isConnected) return;
    e.preventDefault();
    ui.input.focus();
    ui.input.select();
  }, true);

  /* ---------- Current item ----------
     Canvas marks the current tab with .active. Tool links (Lessons, Course
     Resources…) redirect to another page, where Canvas marks nothing. Then
     we highlight the tab the student clicked (or one whose link is this
     page) with data-cf-current. Paint only; Canvas's markup is untouched. */
  const TAB_KEY = 'cfCourseTab';
  function markCurrent() {
    const tabs = document.getElementById('section-tabs');
    for (const a of document.querySelectorAll('#section-tabs a[data-cf-current]')) a.removeAttribute('data-cf-current');
    const id = courseId();
    if (!tabs || !id) return;
    const links = [...tabs.querySelectorAll(':scope > li > a[href]')];
    const native = links.find((a) => a.classList.contains('active') || a.getAttribute('aria-current') === 'page');
    if (native) { remember(id, native); return; }
    const here = location.pathname.replace(/\/+$/, '');
    let pick = links.find((a) => { try { return new URL(a.href).pathname.replace(/\/+$/, '') === here; } catch { return false; } });
    if (!pick) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(TAB_KEY) || 'null');
        if (saved?.course === id) pick = links.find((a) => a.getAttribute('href') === saved.href);
      } catch { /* storage blocked */ }
    }
    pick?.setAttribute('data-cf-current', '');
  }
  function remember(id, a) {
    try { sessionStorage.setItem(TAB_KEY, JSON.stringify({ course: id, href: a.getAttribute('href') })); } catch { /* storage blocked */ }
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('#section-tabs > li > a[href]');
    if (a && courseId()) remember(courseId(), a);
  }, true);

  function renderAll() {
    if (!CF.active) return;
    renderSections();
    renderSearch();
    renderHead();
    markCurrent();
  }

  CF.on('apply', renderAll);
  CF.on('route', renderAll);
  CF.on('data', renderAll);
  CF.on('teardown', () => { ui.root = null; for (const a of document.querySelectorAll('[data-cf-current]')) a.removeAttribute('data-cf-current'); });

  CF.whenBody(() => {
    let q = 0;
    new MutationObserver(() => {
      if (q || !CF.active || (CF.page !== 'course' && CF.page !== 'grades')) return;
      q = requestAnimationFrame(() => {
        q = 0;
        if (document.getElementById('section-tabs') && (!document.getElementById('cf-course-search') || !document.getElementById('cf-course-head'))) renderAll();
      });
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
