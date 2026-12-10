// StudyRoom: dashboard course cards (Stoneware catalog style).
// Covers, nicknames, pinning, the [All | Active | Pinned] filter pills, the
// "INLS 778 · Fall 2026 · Teacher" line and per-card status pills.
//
// Native cards are never edited. Everything is done with one generated <style>
// that targets cards by their course link, e.g.
//   .ic-DashboardCard:has(a.ic-DashboardCard__link[href$="/courses/123"])
// Covers, nicknames and pins are edited in the drawer's "Themes & covers"
// section (opened from [Customize] beside the filter pills), so nothing
// floats over the cards.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.courseCustomizer) return;
  CF.courseCustomizer = true;

  const { h, icon } = CF;

  // Built-in covers: drawn with CSS, nothing downloaded. Muted on purpose.
  const PRESETS = {
    minimal: { label: 'Minimal', css: 'linear-gradient(160deg, #e2e8f0 0%, #cbd5e1 100%)' },
    architecture: { label: 'Architecture', css: 'repeating-linear-gradient(115deg, rgba(255,255,255,.07) 0 2px, transparent 2px 26px), repeating-linear-gradient(25deg, rgba(255,255,255,.05) 0 1px, transparent 1px 40px), linear-gradient(160deg, #475569 0%, #1e293b 100%)' },
    lofi: { label: 'Lo-Fi', css: 'radial-gradient(120% 90% at 15% 10%, #d6c5b4 0%, transparent 55%), radial-gradient(90% 90% at 90% 100%, #8a7f9c 0%, transparent 60%), #b9aea3' },
    nature: { label: 'Nature', css: 'radial-gradient(100% 80% at 80% 0%, #b7c4ad 0%, transparent 60%), linear-gradient(170deg, #8fa287 0%, #4d5e4b 100%)' },
    gradient: { label: 'Gradient', css: 'linear-gradient(135deg, #94a3b8 0%, #64748b 45%, #334155 100%)' },
    dusk: { label: 'Dusk', css: 'radial-gradient(90% 70% at 85% 10%, #c4a7a1 0%, transparent 60%), linear-gradient(180deg, #5b5f7a 0%, #2f3247 100%)' },
    clay: { label: 'Clay', css: 'repeating-radial-gradient(circle at 20% 120%, rgba(255,255,255,.06) 0 2px, transparent 2px 18px), linear-gradient(160deg, #a98467 0%, #6c584c 100%)' },
  };
  // "Curated covers": each course without a chosen cover gets one of these,
  // picked from its id so it never changes between visits.
  const CURATED = ['architecture', 'nature', 'lofi', 'dusk', 'gradient', 'clay'];
  // Illustrated packs (content/art.js): patterns and painted scenes.
  Object.assign(PRESETS, CF.art?.PRESETS || {});

  const CARD = '.ic-DashboardCard';
  let query = '';             // toolbar "Find a course" text (not saved)
  let todayOpen = false;      // "Your today" dropdown (not saved: it floats over the cards)
  let todayDialogBody = null; // builds the dialog's contents from the latest numbers

  function setTodayOpen(open) {
    todayOpen = open;
    const root = document.getElementById('cf-view-switch')?.shadowRoot;
    const bar = root?.querySelector('.today-bar');
    if (!bar) return;
    bar.dataset.open = String(open);
    bar.querySelector('.today-trigger')?.setAttribute('aria-expanded', String(open));
    const panel = bar.querySelector('.today-panel');
    if (panel) panel.hidden = !open;
  }
  function closeToday(root) {
    setTodayOpen(false);
    const dlg = root?.querySelector('.today-dlg');
    if (dlg?.open) dlg.close();
  }
  // Click outside or Esc closes the dropdown.
  document.addEventListener('click', (e) => {
    if (!todayOpen) return;
    const host = document.getElementById('cf-view-switch');
    const bar = host?.shadowRoot?.querySelector('.today-bar');
    if (bar && !e.composedPath().includes(bar)) setTodayOpen(false);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !todayOpen) return;
    setTodayOpen(false);
    document.getElementById('cf-view-switch')?.shadowRoot?.querySelector('.today-trigger')?.focus();
  });

  function openTodayDialog(root) {
    let dlg = root.querySelector('.today-dlg');
    if (!dlg) {
      dlg = h('dialog', { class: 'today-dlg', 'aria-labelledby': 'cf-today-dlg-t' },
        h('header', { class: 'today-dlg__head' },
          h('h2', { class: 'today-dlg__title', id: 'cf-today-dlg-t', text: 'Your day' }),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: () => dlg.close() }, icon('close', 20))),
        h('div', { class: 'today-dlg__body' }));
      // Clicking the dimmed backdrop closes it.
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
      root.append(dlg);
    }
    dlg.querySelector('.today-dlg__body').replaceChildren(todayDialogBody?.() || '');
    dlg.showModal();
  }
  const sel = (id) => `${CARD}:has(a.ic-DashboardCard__link[href$="/courses/${id}"])`;

  function courseIdOf(card) {
    const href = card?.querySelector('a.ic-DashboardCard__link')?.getAttribute('href') || '';
    return href.match(/\/courses\/(\d+)/)?.[1] || null;
  }

  function nativeName(card) {
    return card.querySelector('.ic-DashboardCard__header-title')?.textContent.trim()
      || card.getAttribute('aria-label') || 'Course';
  }

  CF.displayName = (id, fallback) => CF.courses[id]?.nickname || fallback;

  function coverCss(cover) {
    if (!cover) return null;
    if (cover.startsWith('preset:')) return PRESETS[cover.slice(7)]?.css || null;
    if (cover.startsWith('upload:')) {
      const uid = cover.slice(7);
      const item = uploads[uid];
      if (!item?.data) return null;
      return `center / cover no-repeat url(${CF.cssString(item.data)})`;
    }
    if (cover.startsWith('photo:')) {
      const pid = cover.slice(6);
      if (!/^\d+$/.test(pid)) return null;
      if (photos[pid]) return `center / cover no-repeat url(${CF.cssString(photos[pid])})`;
      fetchPhoto(pid);
      return PRESETS.gradient.css; // until the download finishes
    }
    if (/^(https:|data:image\/)/.test(cover)) return `center / cover no-repeat url(${CF.cssString(cover)})`;
    return null;
  }

  /* ---------- Generated styles ---------- */

  function render() {
    if (!CF.active) return;
    const s = CF.settings;
    const rules = [];
    for (const [id, c] of Object.entries(CF.courses)) {
      if (!/^\d+$/.test(id)) continue;
      const bg = coverCss(c.cover);
      if (bg) {
        rules.push(`body.cf-active[data-canvas-page="dashboard"] ${sel(id)} .ic-DashboardCard__header_hero { background: ${bg} !important; opacity: 1 !important; filter: none !important; }`);
      }
      if (c.nickname) {
        // Nickname on top; Canvas's own course name stays visible under it.
        rules.push(`body.cf-active[data-canvas-page="dashboard"] ${sel(id)} .ic-DashboardCard__header-title::before { content: ${CF.cssString(c.nickname)}; display: block; }`);
        rules.push(`body.cf-active[data-canvas-page="dashboard"] ${sel(id)} .ic-DashboardCard__header-title > span { display: block; color: var(--cf-text-secondary) !important; font-size: 12px !important; font-weight: 500 !important; }`);
      }
    }

    // Curated covers for courses without a chosen one.
    if (s.coverStyle === 'curated' || !s.coverStyle) {
      for (const card of document.querySelectorAll(CARD)) {
        const id = courseIdOf(card);
        if (!id || coverCss(CF.courses[id]?.cover)) continue;
        const preset = PRESETS[CURATED[Number(id) % CURATED.length]];
        rules.push(`body.cf-active.cf-cover-curated[data-canvas-page="dashboard"] ${sel(id)} .ic-DashboardCard__header_hero { background: ${preset.css} !important; }`);
      }
    }

    // Row 2: Canvas's own subtitle and term, exactly as Canvas writes them,
    // plus the teacher's name added after the term.
    const P = 'body.cf-active[data-canvas-page="dashboard"]';
    for (const card of document.querySelectorAll(CARD)) {
      const id = courseIdOf(card);
      if (!id) continue;
      const info = CF.courseById?.(id);
      const acts = card.querySelectorAll('.ic-DashboardCard__action').length;
      rules.push(`${P} ${sel(id)} { --cf-acts: ${acts}; }`);
      if (info?.teacher) rules.push(`${P} ${sel(id)} .ic-DashboardCard__header-term::after { content: ${CF.cssString(`\u00a0· ${info.teacher}`)}; }`);
      // The one exception to "never hide Canvas content", approved by the
      // owner (Dec 7, 2026): many schools' course codes repeat the course name
      // ("ILS MS Student Resources" twice). Only when the subtitle is exactly
      // the title, fold it out of sight. It stays in the page, screen readers
      // still read it, and any code that differs keeps showing.
      const norm = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const sub = card.querySelector('.ic-DashboardCard__header-subtitle');
      if (sub && norm(sub) && norm(sub) === norm(card.querySelector('.ic-DashboardCard__header-title'))) {
        rules.push(`${P} ${sel(id)} .ic-DashboardCard__header-subtitle { position: absolute !important; width: 1px !important; height: 1px !important; overflow: hidden !important; clip: rect(0 0 0 0) !important; white-space: nowrap !important; margin: 0 !important; padding: 0 !important; }`);
        rules.push(`${P} ${sel(id)} .ic-DashboardCard__header-subtitle + .ic-DashboardCard__header-term:not(:empty)::before { content: none !important; }`);
      }
    }

    // Row 3: status pill from the deadline feed.
    const due = dueByCourse();
    for (const [id, st] of due) {
      rules.push(`${P} ${sel(id)} .ic-DashboardCard__header_content::after { content: ${CF.cssString(st.text)}; }`);
      rules.push(`${P} ${sel(id)} .ic-DashboardCard__header_content { --cf-pill-fg: var(${st.tone === 'red' ? '--cf-status-urgent' : '--cf-text-secondary'}); --cf-pill-bg: var(${st.tone === 'red' ? '--cf-status-urgent-bg' : '--cf-bg-pill'}); }`);
    }

    // Filters: Crunch Mode (one course) wins, then [All | Active | Pinned].
    const pinned = Object.keys(CF.courses).filter((id) => CF.courses[id].pinned && /^\d+$/.test(id));
    let only = null;
    if (s.focusCourse && /^\d+$/.test(s.focusCourse)) only = [s.focusCourse];
    else if (s.filter === 'pinned') only = pinned;
    else if (s.filter === 'active') only = [...due.keys()].filter((id) => due.get(id).week);
    if (only) {
      const keep = only.map((id) => `[href$="/courses/${id}"]`).join(',');
      rules.push(only.length
        ? `${P} ${CARD}:not(:has(a.ic-DashboardCard__link:is(${keep}))) { display: none !important; }`
        : `${P} ${CARD} { display: none !important; }`);
    }
    // Find a course (toolbar search): hide cards whose name doesn't match.
    const q = query.trim().toLowerCase();
    if (q) {
      const hits = [...document.querySelectorAll(CARD)].filter((card) => {
        const id = courseIdOf(card);
        const info = id && CF.courseById?.(id);
        return [nativeName(card), CF.courses[id]?.nickname, info?.code, info?.name].some((t) => t && t.toLowerCase().includes(q));
      }).map(courseIdOf).filter(Boolean);
      const keep = hits.map((id) => `[href$="/courses/${id}"]`).join(',');
      rules.push(hits.length
        ? `${P} ${CARD}:not(:has(a.ic-DashboardCard__link:is(${keep}))) { display: none !important; }`
        : `${P} ${CARD} { display: none !important; }`);
    }
    // Sort: flex/grid `order` on each card's slot; the DOM is never moved.
    if (s.sort === 'due' || s.sort === 'name') {
      const list = [...document.querySelectorAll(CARD)].map((card) => {
        const id = courseIdOf(card);
        return { id, name: CF.displayName(id, nativeName(card)), next: due.get(id)?.next ?? Infinity };
      }).filter((c) => c.id);
      list.sort(s.sort === 'due'
        ? (a, b) => a.next - b.next || a.name.localeCompare(b.name)
        : (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      list.forEach((c, i) => rules.push(`${P} :is(.ic-DashboardCard__box__container, .ic-DashboardCard__box) > :is(${sel(c.id)}, :has(${sel(c.id)})) { order: ${i + 1} !important; }`));
    }
    for (const id of pinned) {
      rules.push(`${P} ${sel(id)} .ic-DashboardCard__header_image::after { content: "Pinned"; }`);
    }
    // Stickers: one per card, interleaved across selected sets, in the cover's corner.
    if (CF.art && CF.art.parseStickers(s.sticker).length) {
      [...document.querySelectorAll(CARD)].forEach((card, i) => {
        const id = courseIdOf(card);
        const art = id && CF.art.sticker(s.sticker, i);
        if (art) rules.push(`${P} ${sel(id)} .ic-DashboardCard__header_image::before { content: ""; background: ${art} center / contain no-repeat; }`);
      });
    }
    CF.setDynamicStyle('cards', rules.join('\n'));
    renderSwitcher();
  }

  /* ---------- Deadlines per course (for pills and the Active filter) ---------- */

  const HOUR = 3600e3;
  function dueByCourse() {
    const out = new Map();
    const items = CF.deadlines?.items || [];
    const now = Date.now();
    for (const it of items) {
      const ms = it.due - now;
      if (!it.courseId || ms < -3 * 24 * HOUR || ms > 7 * 24 * HOUR) continue;
      const st = out.get(it.courseId) || { soon: 0, week: 0, next: null };
      if (ms < 24 * HOUR) st.soon++;
      st.week++;
      if (!st.next || it.due < st.next) st.next = it.due;
      out.set(it.courseId, st);
    }
    for (const st of out.values()) {
      const ms = st.next - now;
      if (st.soon) {
        if (ms < 0) st.text = '● Overdue';
        else if (st.soon > 1) st.text = `● ${st.soon} due soon`;
        else st.text = ms < HOUR ? '● Due in under an hour' : `● Due in ${Math.floor(ms / HOUR)} hr${Math.floor(ms / HOUR) === 1 ? '' : 's'}`;
        st.tone = 'red';
      } else {
        st.text = `${st.week} due this week`;
        st.tone = 'slate';
      }
    }
    return out;
  }

  /* ---------- Filter pills: [ All courses 4 ] [ Active ] [ Pinned ] ---------- */

  function renderSwitcher() {
    const existing = document.getElementById('cf-view-switch');
    if (CF.page !== 'dashboard') { existing?.remove(); return; }
    const layout = document.querySelector('.ic-Dashboard-header__layout');
    if (!layout) return;
    // List View (Planner) or Recent Activity: there are no cards to filter.
    const activity = document.getElementById('dashboard-activity');
    const feed = !!document.body?.classList.contains('dashboard-is-planner')
      || (!!activity && getComputedStyle(activity).display !== 'none' && !document.querySelector(CARD));
    CF.setBodyClass('cf-dash-feed', feed);
    const { root } = CF.mountHost('cf-view-switch', 'styles/widgets.css', (host) => layout.prepend(host));
    const cards = [...document.querySelectorAll(CARD)].map(courseIdOf).filter(Boolean);
    const due = dueByCourse();
    const counts = {
      all: cards.length,
      active: cards.filter((id) => due.get(id)?.week).length,
      pinned: cards.filter((id) => CF.courses[id]?.pinned).length,
    };
    const FILTERS = [['all', 'All courses'], ['active', 'Due this week'], ['pinned', 'Pinned']];
    const TIPS = { active: 'Courses with work due in the next 7 days', pinned: counts.pinned ? '' : 'Pin courses under Classes in Settings' };
    const st = CF.settings;
    // All courses / Due this week / Pinned, as a dropdown like Sort and Display.
    const cur = FILTERS.find(([k]) => k === (st.filter || 'all')) || FILTERS[0];
    const filters = dropdown('filter', [icon('cards', 18), h('span', { class: 'dd__v', text: cur[1] }), h('span', { class: 'dd__count', text: String(counts[cur[0]]) })], [
      { items: FILTERS.map(([id, label]) => ({ label, n: counts[id], hint: TIPS[id] || '', on: cur[0] === id, pick: () => CF.save({ filter: id }) })) },
    ], 'Show courses', `${cur[1]}, ${counts[cur[0]]}`);

    // Compact Linear/Notion-style Display popover: inline segmented controls
    // for Layout / Card size / Sort, a single Blur grades toggle, Shuffle covers,
    // and the Canvas native caution section (~half the height of stacked menus).
    const SORTS = [['canvas', 'Canvas'], ['due', 'Due'], ['name', 'A–Z']];
    const view = st.view === 'list' ? 'list' : 'grid';
    const cardLayout = ['gallery', 'staggered', 'split'].includes(st.cardLayout) ? st.cardLayout : 'gallery';
    const nativeOpt = document.querySelector('[data-testid="dashboard-options-button"]');
    const nativeNew = document.querySelector('[data-testid="switch-to-new-dashboard-button"]');
    const displayMenu = dropdown('display', [icon('sliders', 18), h('span', { text: 'Display' })], [
      { seg: true, title: 'Layout', items: [
        { label: 'Gallery', on: view === 'grid' && cardLayout === 'gallery', pick: () => CF.save({ view: 'grid', cardLayout: 'gallery' }) },
        { label: 'Staggered', on: view === 'grid' && cardLayout === 'staggered', pick: () => CF.save({ view: 'grid', cardLayout: 'staggered' }) },
        { label: 'Split', on: view === 'grid' && cardLayout === 'split', pick: () => CF.save({ view: 'grid', cardLayout: 'split' }) },
        { label: 'List', on: view === 'list', pick: () => CF.save({ view: 'list' }) }] },
      { seg: true, title: 'Card size', items: [
        { label: 'Compact', on: st.density !== 'spacious', pick: () => CF.save({ density: 'compact' }) },
        { label: 'Spacious', on: st.density === 'spacious', pick: () => CF.save({ density: 'spacious' }) }] },
      { seg: true, title: 'Your day opens as', items: [
        { label: 'Dropdown', on: st.todayStyle !== 'dialog', pick: () => CF.save({ todayStyle: 'dropdown' }) },
        { label: 'Dialog', on: st.todayStyle === 'dialog', pick: () => CF.save({ todayStyle: 'dialog' }) }] },
      { seg: true, title: 'Sort', items: SORTS.map(([id, label]) => ({ label, on: (st.sort || 'canvas') === id, pick: () => CF.save({ sort: id }) })) },
      { items: [
        { label: 'Blur grades', icon: st.blurGrades ? 'eyeOff' : 'eye', toggle: true, on: !!st.blurGrades, pick: () => CF.save({ blurGrades: !st.blurGrades }) },
        { label: 'Shuffle covers', icon: 'shuffle', action: true, pick: () => CF.covers.shuffle() }] },
      { title: 'Canvas · Native', warn: true, items: [
        nativeOpt ? { label: 'Dashboard options', icon: 'menu', action: true, pick: () => nativeOpt.click() } : null,
        nativeNew ? { label: 'Canvas’s new dashboard…', icon: 'grid', action: true, pick: () => CF.widgetsDialog?.open() } : null,
      ].filter(Boolean) },
    ].filter((g) => g.items.length), 'Display options');
    const customize = h('button', { type: 'button', class: 'tb__btn tb__btn--cust', 'aria-haspopup': 'dialog', 'aria-label': 'Customize themes and covers', title: 'Customize themes and covers', onclick: () => CF.openCustomize?.() },
      icon('palette', 18), h('span', { class: 'tb__lbl', text: 'Customize' }));

    // Search sits in the toolbar row between the filter and Display. It is
    // built once and kept, so focus stays put while you type.
    let search = root.querySelector('.tb-search');
    if (!search) {
      const clearBtn = h('button', {
        type: 'button',
        class: 'icon-btn big-search__clear',
        'aria-label': 'Clear search',
        onclick: () => {
          query = '';
          inp.value = '';
          search.classList.remove('has-value');
          inp.focus();
          render();
        },
      }, icon('close', 16));
      const inp = h('input', {
        type: 'text',
        class: 'big-search',
        placeholder: 'Search courses',
        autocomplete: 'off',
        'aria-label': 'Search your courses',
        oninput: (e) => {
          query = e.target.value;
          search.classList.toggle('has-value', Boolean(query));
          render();
        },
      });
      search = h('div', { class: 'big-search__wrap tb-search', role: 'search' }, inp, clearBtn);
    }
    const hr = new Date().getHours();
    const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const first = (CF.data?.me?.name || '').split(/\s+/)[0];
    const todayStr = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

    // 2. Visually discernible floating "Your today" inline accordion
    let todayBox = root.querySelector('.today-bar');
    if (!todayBox) {
      todayBox = h('section', { class: 'today-bar', 'aria-label': 'Your today' });
      root.append(todayBox);
    }
    const allDue = CF.deadlines?.items || [];
    const nowMs = Date.now();
    const due24 = allDue.filter((it) => it.due - nowMs < 24 * HOUR);
    const dueWeekList = allDue.filter((it) => it.due - nowMs >= 0 && it.due - nowMs <= 7 * 24 * HOUR);
    const clsToday = CF.classes?.today?.() || { any: false, total: 0, list: [] };
    const inboxBadge = document.querySelector('#global_nav_conversations_link .menu-item__badge')?.textContent?.trim();
    const unreadCount = inboxBadge && inboxBadge !== '0' ? inboxBadge : '0';
    const isTodayOpen = todayOpen;

    const nextUp = allDue[0] || null;
    const nextCourse = nextUp ? (CF.displayName?.(nextUp.courseId, null) || CF.shortCode?.(nextUp.course || '') || nextUp.course || '') : '';
    const bentoHero = nextUp
      ? h('article', { class: 'bento-hero' },
        h('div', { class: 'bento-kicker' },
          h('span', { text: CF.deadlines?.countdown ? CF.deadlines.countdown(nextUp.due - nowMs) : 'Due soon' }),
          h('span', { text: 'Up next' })),
        h('h3', { text: nextUp.title }),
        h('p', { text: [nextCourse, CF.deadlines?.when ? CF.deadlines.when(nextUp.due) : ''].filter(Boolean).join(' · ') }),
        h('div', { class: 'bento-actions' },
          nextUp.url && nextUp.url !== '#'
            ? h('a', { class: 'ink-pill sm', href: nextUp.url, text: 'Open assignment' })
            : null))
      : h('article', { class: 'bento-hero' },
        h('div', { class: 'bento-kicker' }, h('span', { text: 'All clear' }), h('span', { text: 'Up next' })),
        h('h3', { text: 'Nothing due soon' }),
        h('p', { text: 'You’re caught up on upcoming Canvas deadlines.' }));

    const classesCard = h('button', {
      type: 'button',
      class: 'bento-card',
      onclick: () => { closeToday(root); CF.openSettings?.('classes'); },
    },
      h('span', { class: 'bento-card__head' },
        h('span', { text: 'Today’s classes' }),
        h('span', { text: clsToday.any ? `${clsToday.total} scheduled` : 'Add schedule' })),
      clsToday.list.length
        ? h('span', { class: 'bento-classes' }, clsToday.list.slice(0, 3).map((c) =>
          h('span', { class: 'bento-class' },
            h('span', { class: 'bento-class__tm', text: c.live ? 'Now' : c.start }),
            h('span', { text: c.title }),
            c.room ? h('span', { class: 'bento-class__rm', text: c.room }) : null)))
        : h('span', { class: 'bento-empty', text: clsToday.any ? 'No more classes today.' : 'Add your weekly class times in Settings.' }));

    const weekCard = h('button', {
      type: 'button',
      class: 'bento-card',
      onclick: () => { closeToday(root); CF.save({ filter: 'active' }); },
    },
      h('span', { class: 'bento-card__head' }, h('span', { text: 'This week' }), icon('chevron', 14)),
      h('span', {}, h('span', { class: 'stat-big', text: String(dueWeekList.length) }), h('span', { class: 'stat-unit', text: 'due' })),
      h('span', { class: 'stat-foot', text: due24.length ? `${due24.length} in 24h` : 'None urgent' }));

    const inboxCard = h('a', {
      class: 'bento-card',
      href: '/conversations',
    },
      h('span', { class: 'bento-card__head' }, h('span', { text: 'Inbox' }), icon('chevron', 14)),
      h('span', {}, h('span', { class: 'stat-big', text: unreadCount }), h('span', { class: 'stat-unit', text: 'unread' })),
      h('span', { class: 'stat-foot', text: 'Open Canvas Inbox' }));

    // Your today: one prominent line (greeting, date, what needs you), then
    // the details open as a dropdown over the cards or as a dialog, so the
    // course cards never move.
    const asDialog = st.todayStyle === 'dialog';
    const bento = () => h('div', { class: 'bento' }, bentoHero, h('div', { class: 'bento-col' }, classesCard, h('div', { class: 'bento-pair' }, weekCard, inboxCard)));
    todayBox.dataset.open = String(isTodayOpen && !asDialog);
    todayBox.replaceChildren(
      h('button', {
        type: 'button',
        class: 'today-trigger',
        'aria-expanded': asDialog ? null : String(isTodayOpen),
        'aria-haspopup': asDialog ? 'dialog' : null,
        'aria-controls': asDialog ? null : 'cf-today-panel',
        onclick: (e) => { e.stopPropagation(); if (asDialog) openTodayDialog(root); else setTodayOpen(!todayOpen); },
      },
        h('span', { class: 'today-badge', 'aria-hidden': 'true' }, icon('sun', 18)),
        h('span', { class: 'today-title-group' },
          h('span', { class: 'today-title' }, first ? [`${greet}, `, h('strong', { text: first })] : greet),
          h('span', { class: 'today-sub', text: [todayStr, CF.data?.term].filter(Boolean).join(' · ') })),
        h('span', { class: 'today-facts' },
          due24.length
            ? h('span', { class: 'tf tf--urgent' }, h('span', { class: 'tf-dot', 'aria-hidden': 'true' }), h('b', { text: `${due24.length} due in 24h` }))
            : h('span', { class: 'tf' }, h('b', { text: 'All clear' }), ' next 24h'),
          clsToday.any ? h('span', { class: 'tf' }, h('b', { text: String(clsToday.total) }), ` class${clsToday.total === 1 ? '' : 'es'}`) : null,
          h('span', { class: 'tf' }, h('b', { text: unreadCount }), ' unread')),
        h('span', { class: 'ink-pill sm today-cta' },
          h('span', { text: 'Your day' }),
          h('span', { class: 'today-chev', 'aria-hidden': 'true' }, icon(asDialog ? 'chevron' : 'down', 16)))),
      ...(CF.studyButton ? [CF.studyButton()] : []),
      ...(asDialog ? [] : [h('div', { class: 'today-panel', id: 'cf-today-panel', role: 'region', 'aria-label': 'Your day', hidden: !isTodayOpen }, bento())]));
    // An open dialog keeps showing current numbers.
    const dlg = root.querySelector('.today-dlg');
    if (dlg?.open) dlg.querySelector('.today-dlg__body').replaceChildren(bento());
    todayDialogBody = bento;

    // 3. Quiet Courses Section Toolbar
    let row = root.querySelector('.tb');
    if (!row) {
      root.querySelector('.switch-row')?.remove();
      row = h('div', { class: 'tb' },
        h('div', { class: 'tb__slot', 'data-slot': 'tabs' }),
        h('div', { class: 'tb__slot tb__search', 'data-slot': 'search' }),
        h('div', { class: 'tb__slot tb__end', 'data-slot': 'end' }));
      root.append(row);
    }
    root.querySelector('.tb__head')?.remove();
    const crunchId = /^\d+$/.test(st.focusCourse || '') ? st.focusCourse : '';
    const crunchName = crunchId ? (CF.displayName?.(crunchId, null) || CF.shortCode?.(CF.courseById?.(crunchId)?.code || '') || 'one course') : '';
    const crunchChip = crunchId
      ? h('div', { class: 'crunch', role: 'status', title: `Crunch mode is on: only ${crunchName} is showing` },
        icon('bolt', 14),
        h('span', { class: 'crunch__text' }, h('span', { class: 'sr', text: 'Crunch mode: ' }), 'Only ', h('strong', { text: crunchName })),
        h('button', { type: 'button', class: 'crunch__off', 'aria-label': 'Turn off crunch mode and show all courses', title: 'Show all courses',
          onclick: () => { CF.save({ focusCourse: '' }); } }, h('span', { text: 'Show all' }), icon('close', 13)))
      : '';
    row.querySelector('[data-slot="tabs"]').replaceChildren(filters, crunchChip);
    const searchSlot = row.querySelector('[data-slot="search"]');
    if (search.parentNode !== searchSlot) searchSlot.append(search);
    row.querySelector('[data-slot="end"]').replaceChildren(displayMenu, customize);
  }

  /* ---------- Dropdown (toolbar) ----------
     groups: [{ title?, items: [{ label, on, pick, icon?, hint? }] }]
     Closes on pick, outside click or Esc; arrow keys move between items. */
  function dropdown(key, face, groups, name, value) {
    const menuId = `cf-dd-${key}`;
    const wrap = h('div', { class: 'dd', 'data-k': key });
    const btn = h('button', { type: 'button', class: 'tb__btn dd__btn', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': menuId },
      face, h('span', { class: 'dd__caret' }, icon('down', 18)));
    if (name) btn.setAttribute('aria-label', `${name}: ${value || btn.textContent.trim()}`);
    const items = [];
    const menu = h('div', { class: `dd__menu${groups.some((g) => g.seg) ? ' dd__menu--compact' : ''}`, id: menuId, role: 'menu', 'aria-label': name || null, hidden: true },
      groups.map((g) => {
        if (g.seg) {
          return h('div', { class: 'dd__group dd__group--seg', role: 'group', 'aria-label': g.title || null },
            h('span', { class: 'dd__seglabel', 'aria-hidden': 'true', text: g.title }),
            h('div', { class: 'dd__seg' }, g.items.map((it) => {
              const b = h('button', { type: 'button', class: 'dd__item dd__segbtn', role: 'menuitemradio', 'aria-checked': String(!!it.on), tabindex: '-1',
                onclick: () => { close(true); it.pick(); } },
                h('span', { class: 'dd__segcheck', 'aria-hidden': 'true' }, icon('check', 16)),
                h('span', { text: it.label }));
              items.push(b);
              return b;
            })));
        }
        return h('div', { class: `dd__group${g.warn ? ' dd__group--warn' : ''}`, role: 'group', 'aria-label': g.title || null },
          g.title ? h('p', { class: 'dd__title', 'aria-hidden': 'true' }, g.warn ? icon('alert', 12) : null, h('span', { text: g.title })) : null,
          g.items.map((it) => {
            const role = it.toggle ? 'menuitemcheckbox' : it.action ? 'menuitem' : 'menuitemradio';
            const b = h('button', { type: 'button', class: `dd__item${it.action ? ' dd__item--action' : ''}${it.toggle ? ' dd__item--toggle' : ''}`, role, 'aria-checked': it.action ? null : String(!!it.on), tabindex: '-1',
              onclick: () => { close(true); it.pick(); } },
            it.icon ? h('span', { class: 'dd__ic' }, icon(it.icon, 15)) : null,
            h('span', { class: 'dd__label' }, h('span', { text: it.label }), it.hint ? h('span', { class: 'dd__hint', text: it.hint }) : null),
            it.n != null ? h('span', { class: 'dd__n', text: String(it.n) }) : null,
            it.toggle
              ? h('span', { class: `dd__switch${it.on ? ' is-on' : ''}`, 'aria-hidden': 'true' }, h('span', { class: 'dd__thumb' }, icon('check', 12)))
              : h('span', { class: 'dd__check' }, icon('check', 18)));
            items.push(b);
            return b;
          }));
      }));
    const onDoc = (e) => {
      if (!wrap.isConnected) { document.removeEventListener('pointerdown', onDoc, true); return; }
      if (!e.composedPath().includes(wrap)) close();
    };
    function open() {
      menu.hidden = false; wrap.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true');
      (items.find((b) => b.getAttribute('aria-checked') === 'true') || items[0])?.focus();
      setTimeout(() => document.addEventListener('pointerdown', onDoc, true));
    }
    function close(focusBtn) {
      menu.hidden = true; wrap.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onDoc, true);
      if (focusBtn) btn.focus();
    }
    btn.addEventListener('click', () => (menu.hidden ? open() : close()));
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); open(); } });
    menu.addEventListener('keydown', (e) => {
      const i = items.indexOf(e.target.closest?.('.dd__item'));
      if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); close(e.key === 'Escape'); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); items[e.key === 'Home' ? 0 : items.length - 1]?.focus(); }
    });
    wrap.append(btn, menu);
    return wrap;
  }
  CF.renderCards = () => render();

  /* ---------- Photo covers ----------
     "photo:<id>" covers come from Lorem Picsum (photos under the Unsplash
     license, no account or key). A photo is downloaded once, without
     cookies or a referrer, shrunk, and kept in chrome.storage.local, so the
     dashboard never loads it from the web again. */

  const PHOTO_PACKS = [
    { id: 'landscapes', label: 'Landscapes', photos: [28, 231, 287, 434, 511, 651, 910, 1015, 1036, 1043, 938, 980] },
    { id: 'coast', label: 'Coast & water', photos: [14, 147, 266, 385, 483, 574, 700, 875, 973, 994, 1050, 1057] },
    { id: 'quiet', label: 'Quiet & muted', photos: [77, 154, 196, 273, 280, 406, 728, 735, 805, 847, 931, 1064] },
    { id: 'city', label: 'City & stone', photos: [84, 238, 259, 308, 322, 392, 420, 448, 616, 693, 868, 945, 1029] },
    { id: 'golden', label: 'Golden hour', photos: [112, 413, 427, 553, 791, 896, 525, 301, 987, 903, 1022, 721] },
  ];
  const photoUrl = (id, w = 1200, hgt = 675) => `https://picsum.photos/id/${id}/${w}/${hgt}`;

  let photos = {};            // id → data: URL
  let uploads = {};           // uid → { id, name, data, bytes, addedAt }
  const MAX_UPLOADS = 40;
  const loading = new Set();
  if (CF.alive()) {
    chrome.storage.local.get({ cfPhotos: {}, cfUploads: {} }).then(({ cfPhotos, cfUploads }) => {
      photos = cfPhotos || {};
      uploads = cfUploads || {};
      render();
      CF.emit?.('uploads');
    }).catch(() => {});
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'local' || !CF.alive()) return;
      if (ch.cfUploads) {
        uploads = ch.cfUploads.newValue || {};
        render();
        CF.emit?.('uploads');
      }
    });
  }

  function listUploads() {
    return Object.values(uploads)
      .filter((u) => u && u.id && typeof u.data === 'string' && u.data.startsWith('data:image/'))
      .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  }

  function uploadBytes() {
    return listUploads().reduce((sum, u) => sum + (Number(u.bytes) || Math.round((u.data.length * 3) / 4)), 0);
  }

  async function saveUploads(next) {
    uploads = next;
    if (CF.alive()) await chrome.storage.local.set({ cfUploads: uploads });
    render();
    CF.emit?.('uploads');
  }

  async function addUploads(fileList) {
    const files = [...(fileList || [])].filter((f) => f && (!f.type || f.type.startsWith('image/')));
    const cur = { ...uploads };
    const added = [];
    let failed = 0;
    let skipped = 0;
    for (const f of files) {
      if (Object.keys(cur).length >= MAX_UPLOADS) { skipped++; continue; }
      try {
        const data = await shrink(f);
        const id = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const entry = {
          id,
          name: String(f.name || 'Picture').slice(0, 80),
          data,
          bytes: Math.round((data.length * 3) / 4),
          addedAt: Date.now() + added.length,
        };
        cur[id] = entry;
        added.push(entry);
      } catch {
        failed++;
      }
    }
    if (added.length) await saveUploads(cur);
    return { added, failed, skipped };
  }

  async function removeUpload(id) {
    if (!uploads[id]) return;
    const next = { ...uploads };
    delete next[id];
    await saveUploads(next);
    // Clear any course still pointing at this removed picture.
    const ref = `upload:${id}`;
    const patch = {};
    for (const [cid, c] of Object.entries(CF.courses)) {
      if (c?.cover === ref) patch[cid] = { cover: '' };
    }
    if (Object.keys(patch).length) CF.saveCourses(patch);
  }

  async function clearUploads() {
    if (!Object.keys(uploads).length) return;
    await saveUploads({});
    const patch = {};
    for (const [cid, c] of Object.entries(CF.courses)) {
      if (c?.cover?.startsWith('upload:')) patch[cid] = { cover: '' };
    }
    if (Object.keys(patch).length) CF.saveCourses(patch);
  }

  async function fetchPhoto(pid) {
    if (photos[pid] || loading.has(pid) || !CF.alive()) return photos[pid];
    loading.add(pid);
    try {
      const res = await fetch(photoUrl(pid), { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'force-cache' });
      if (!res.ok) throw new Error(String(res.status));
      const data = await shrink(await res.blob());
      photos = { ...photos, [pid]: data };
      // Keep only photos some course still uses (plus this one).
      const used = new Set(Object.values(CF.courses).map((c) => c.cover).filter((c) => c?.startsWith('photo:')).map((c) => c.slice(6)));
      used.add(String(pid));
      for (const k of Object.keys(photos)) if (!used.has(k)) delete photos[k];
      if (CF.alive()) chrome.storage.local.set({ cfPhotos: photos });
      render();
      return data;
    } catch {
      return null;
    } finally {
      loading.delete(pid);
    }
  }

  // Downscale to ≤1200px JPEG so covers stay small in chrome.storage.local.
  async function shrink(fileObj) {
    const bmp = await createImageBitmap(fileObj);
    const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    return c.toDataURL('image/jpeg', 0.82);
  }

  /* ---------- Shuffle ----------
     New random covers for every course, from the pack the courses use now
     (or, with no pack, every built-in cover and photo). Each course gets a
     different cover than it had, and no two share one while the pack has
     enough. "Shuffle on its own" repeats this every hour, day or week, the
     next time the dashboard opens. */
  function packs() {
    return [
      ...(CF.art?.PACKS || []).map((p) => ({ ...p, covers: p.covers.map((k) => `preset:${k}`) })),
      { id: 'stoneware', label: 'Stoneware', desc: 'Built-in art', covers: CURATED.map((k) => `preset:${k}`) },
      ...PHOTO_PACKS.map((p) => ({ id: p.id, label: p.label, desc: `${p.photos.length} photos`, covers: p.photos.map((n) => `photo:${n}`) })),
    ];
  }
  const EVERY = { hour: 3600e3, day: 86400e3, week: 7 * 86400e3 };
  function shuffle({ quiet } = {}) {
    const ids = CF.covers.list().map((c) => c.id);
    if (!ids.length) return 0;
    const cur = ids.map((id) => CF.courses[id]?.cover || '');
    const all = packs();
    const best = all.map((p) => [p, cur.filter((c) => p.covers.includes(c)).length]).sort((a, b) => b[1] - a[1])[0];
    const pool = best && best[1] ? best[0].covers : all.flatMap((p) => p.covers);
    const bag = [...pool].sort(() => Math.random() - 0.5);
    const patch = {};
    ids.forEach((id, i) => {
      let pick = bag.find((c) => c !== cur[i] && !Object.values(patch).some((p) => p.cover === c))
        || pool.filter((c) => c !== cur[i])[Math.floor(Math.random() * Math.max(1, pool.length - 1))] || pool[0];
      patch[id] = { cover: pick };
    });
    CF.saveCourses(patch);
    CF.save({ coverShuffledAt: Date.now() });
    if (CF.settings.coverStyle === 'native') CF.save({ coverStyle: 'curated' });
    if (!quiet) CF.notify?.(`New covers on ${ids.length} course${ids.length === 1 ? '' : 's'}.`);
    return ids.length;
  }
  // On its own: once per period, when the dashboard is open and not mid-edit.
  function autoShuffle() {
    const ms = EVERY[CF.settings.coverShuffle];
    if (!ms || !CF.active || CF.page !== 'dashboard' || CF.draft) return;
    if (Date.now() - (CF.settings.coverShuffledAt || 0) < ms) return;
    if (!CF.covers.list().length) return;
    const n = shuffle({ quiet: true });
    if (n) CF.notify?.(`Fresh covers for ${CF.settings.coverShuffle === 'hour' ? 'this hour' : CF.settings.coverShuffle === 'day' ? 'today' : 'this week'}.`);
  }
  let autoT = 0;
  CF.on('data', () => { clearTimeout(autoT); autoT = setTimeout(autoShuffle, 1200); });
  CF.on('route', () => { clearTimeout(autoT); autoT = setTimeout(autoShuffle, 1200); });
  setInterval(() => { if (CF.alive()) autoShuffle(); }, 5 * 60e3);

  CF.covers = {
    PRESETS, CURATED, PHOTO_PACKS, photoUrl, coverCss, shrink, fetchPhoto, packs, shuffle, EVERY,
    uploads: listUploads,
    uploadUrl: (id) => uploads[id]?.data || '',
    uploadBytes,
    addUploads,
    removeUpload,
    clearUploads,
    MAX_UPLOADS,
    // Course list for the drawer, in dashboard order.
    list() {
      const fromCards = [...document.querySelectorAll(CARD)].map((card) => ({ id: courseIdOf(card), name: nativeName(card) })).filter((c) => c.id);
      if (fromCards.length) return fromCards;
      return (CF.data?.favIds || []).map((id) => ({ id, name: CF.courseById?.(id)?.name || 'Course' }));
    },
    preview(cover, id) {
      return coverCss(cover) || (id ? PRESETS[CURATED[Number(id) % CURATED.length]].css : PRESETS.gradient.css);
    },
  };

  CF.on('apply', render);
  CF.on('data', render);
  CF.on('route', render);

  let lastCardCount = -1;
  // Re-render when Canvas renders the cards (late, via React) or re-renders the header.
  CF.whenBody(() => {
    let q = 0;
    new MutationObserver(() => {
      if (q || !CF.active || CF.page !== 'dashboard') return;
      q = requestAnimationFrame(() => {
        q = 0;
        const n = document.querySelectorAll(CARD).length;
        if (n !== lastCardCount) { lastCardCount = n; render(); }
        else if (!document.getElementById('cf-view-switch') || !!document.body?.classList.contains('dashboard-is-planner') !== !!document.body?.classList.contains('cf-dash-feed')) renderSwitcher();
      });
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
