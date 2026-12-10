// StudyRoom: horizontal top navigation shell (shadow root inside #cf-top-bar).
//
// macOS-style top bar:
//   Left:   StudyRoom brand button (opens Settings ⌘,)
//   Center: Canvas's exact global navigation items (with Account last, red
//           Inbox unread badge, and automatic "More ▾" overflow when a school
//           adds extra links beyond 7)
//   Right:  Let's study pill, Light/Dark switcher, Info/Privacy, Panel toggle
//           (or Widgets on Canvas's new dashboard), and Account avatar
//
// On non-dashboard pages (courses, assignments, grades, inbox, calendar), a
// slim context sub-bar sits directly below with Canvas's ☰ course-menu toggle,
// breadcrumbs, native breadcrumb tools (Immersive Reader), and Today's classes.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.appShell) return;
  CF.appShell = true;

  const { h, icon } = CF;
  // The extension's own icon (the same picture as in Chrome's toolbar).
  function appIcon() {
    let src = '';
    try { src = chrome.runtime.getURL('assets/icons/icon-128.png'); } catch { /* orphaned after a reload */ }
    return h('img', { class: 'ws__icon', src, alt: '', width: '28', height: '28', draggable: 'false' });
  }

  const data = { me: null, courses: [], favIds: [], term: '', loaded: false };
  CF.data = data;

  const schoolName = () => {
    if (CF.settings.school?.trim()) return CF.settings.school.trim();
    const host = location.hostname.replace(/\.instructure\.com$/i, '').split('.')[0] || 'Canvas';
    return host.length <= 4 ? host.toUpperCase() : host[0].toUpperCase() + host.slice(1);
  };
  CF.schoolName = schoolName;

  function shortCode(name) {
    if (!name) return '';
    const m = name.match(/\b([A-Z]{2,5})\s?-?(\d{2,4}[A-Z]?)\b/);
    return m ? `${m[1]} ${m[2]}` : name.length > 26 ? `${name.slice(0, 25)}…` : name;
  }
  CF.shortCode = shortCode;

  CF.courseById = (id) => data.courses.find((c) => String(c.id) === String(id)) || null;

  let loading = null;
  async function loadData() {
    if (loading || data.loaded) return;
    loading = (async () => {
      const [me, all, favs] = await Promise.all([
        CF.api('/api/v1/users/self', { pages: 1 }).catch(() => null),
        CF.api('/api/v1/courses?enrollment_state=active&include[]=term&include[]=teachers&per_page=50', { pages: 2 }).catch(() => []),
        CF.api('/api/v1/users/self/favorites/courses?per_page=50', { pages: 1 }).catch(() => []),
      ]);
      if (me) {
        const roles = (all || []).flatMap((c) => (c.enrollments || []).map((e) => e.type));
        const role = roles.includes('teacher') ? 'Instructor' : roles.includes('ta') ? 'TA' : 'Student';
        data.me = { name: me.short_name || me.name || 'Account', avatar: me.avatar_url || '', role };
      }
      data.courses = (all || []).filter((c) => c && c.id && c.name).map((c) => ({
        id: String(c.id),
        name: c.name,
        code: c.course_code || c.name,
        term: c.term?.name || '',
        teacher: c.teachers?.[0]?.display_name || '',
      }));
      const favIds = (favs || []).map((c) => String(c.id));
      data.favIds = favIds.length ? favIds : data.courses.map((c) => c.id);
      const terms = data.courses.filter((c) => data.favIds.includes(c.id)).map((c) => c.term).filter(Boolean);
      data.term = terms.sort((a, b) => terms.filter((x) => x === b).length - terms.filter((x) => x === a).length)[0] || '';
      data.loaded = true;
      CF.emit('data', data);
    })().finally(() => { loading = null; });
  }

  /* ---------- Native Canvas nav helpers ---------- */

  const native = (id) => document.getElementById(id);

  const badgeOf = (a) => {
    const t = a?.querySelector('.menu-item__badge')?.textContent.trim();
    return t && t !== '0' ? t : '';
  };

  function isCurrent(key, a, href) {
    const p = location.pathname;
    const known = p === '/' || p === '/dashboard' || p === '/courses' || /^\/courses\/\d+/.test(p) || p.startsWith('/calendar') || p.startsWith('/conversations');
    if (key === 'dashboard') return p === '/' || p === '/dashboard';
    if (key === 'courses') return p === '/courses' || /^\/courses\/\d+/.test(p);
    if (key === 'calendar') return p.startsWith('/calendar');
    if (key === 'inbox') return p.startsWith('/conversations');
    if (!known && a?.closest('.ic-app-header__menu-list-item--active')) return true;
    if (href && href !== '#' && href !== '/' && p.startsWith(href)) return true;
    return false;
  }

  function navItem({ key, label, href, nativeEl, count, tone = 'strong' }) {
    const nat = nativeEl || null;
    const isTray = nat && (!nat.getAttribute('href') || nat.getAttribute('href') === '#' || /profile|courses|groups|history|help/.test(nat.id));
    const current = isCurrent(key, nat, href);
    const kids = [
      h('span', { class: 'row__label', text: label }),
      count ? h('span', { class: `count count--${tone}`, text: String(count) }) : null,
    ];
    const click = (e) => {
      if (isTray) { e.preventDefault(); nat.click(); }
    };
    const el = isTray
      ? h('button', { type: 'button', class: `row${current ? ' is-active' : ''}`, onclick: click, 'aria-haspopup': 'dialog', 'data-nav-key': key || null }, kids)
      : h('a', { class: `row${current ? ' is-active' : ''}`, href: href || nat?.getAttribute('href') || '#', 'aria-current': current ? 'page' : null, 'data-nav-key': key || null }, kids);
    return h('li', { 'data-row': key || null }, el);
  }

  function canvasNavItems() {
    const KEYS = {
      global_nav_profile_link: 'account',
      global_nav_dashboard_link: 'dashboard',
      global_nav_courses_link: 'courses',
      global_nav_groups_link: 'groups',
      global_nav_calendar_link: 'calendar',
      global_nav_conversations_link: 'inbox',
      global_nav_history_link: 'history',
      global_nav_help_link: 'help',
    };
    const links = [...document.querySelectorAll('#menu > li > a')]
      .filter((a) => a.id !== 'primaryNavToggle' && a.id !== 'cf-nav-flow-button' && !a.closest('[data-cf]'));
    const rows = links.map((a) => {
      const key = KEYS[a.id] || '';
      const label = a.querySelector('.menu-item__text')?.textContent.trim() || a.getAttribute('aria-label') || 'Link';
      return { key, label, nativeEl: a, href: a.getAttribute('href') || '#', count: badgeOf(a), tone: key === 'inbox' ? 'alert' : 'strong' };
    });
    // Account goes last (after Help).
    const acctAt = links.findIndex((a) => a.id === 'global_nav_profile_link');
    if (acctAt > -1) rows.push(...rows.splice(acctAt, 1));
    if (!rows.length) {
      return [
        { key: 'dashboard', label: 'Dashboard', href: '/' },
        { key: 'courses', label: 'Courses', href: '/courses' },
        { key: 'calendar', label: 'Calendar', href: '/calendar' },
        { key: 'inbox', label: 'Inbox', href: '/conversations' },
      ];
    }
    return rows;
  }

  function buildHorizontalNav() {
    const all = canvasNavItems();
    const MAX_VISIBLE = 7;
    const primary = all.length > MAX_VISIBLE ? all.slice(0, MAX_VISIBLE - 1) : all;
    const overflow = all.length > MAX_VISIBLE ? all.slice(MAX_VISIBLE - 1) : [];

    const list = h('ul', { class: 'hnav__list' }, primary.map(navItem));
    let moreWrap = null;
    if (overflow.length) {
      const menu = h('div', { class: 'hnav__menu', role: 'menu', hidden: true },
        overflow.map((it) => navItem(it).firstChild));
      const btn = h('button', {
        type: 'button',
        class: 'row',
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        onclick: () => {
          const open = menu.hidden;
          menu.hidden = !open;
          btn.setAttribute('aria-expanded', String(open));
          if (open) {
            const onDoc = (e) => {
              if (!moreWrap.isConnected || !e.composedPath().includes(moreWrap)) {
                menu.hidden = true;
                btn.setAttribute('aria-expanded', 'false');
                document.removeEventListener('pointerdown', onDoc, true);
              }
            };
            setTimeout(() => document.addEventListener('pointerdown', onDoc, true));
          }
        },
      }, h('span', { text: 'More' }), icon('down', 14));
      moreWrap = h('div', { class: 'hnav__more' }, btn, menu);
    }
    return h('nav', { class: 'hnav', 'aria-label': 'Primary navigation' }, list, moreWrap);
  }

  /* ---------- Focus / Let's study popup ---------- */

  function focusRow() {
    const li = h('li', { 'data-row': 'focus' },
      h('button', { type: 'button', class: 'row focus-row', onclick: (e) => CF.focusSession?.(e.currentTarget) },
        icon('timer', 16),
        h('span', { class: 'row__label', text: 'Study timer' }),
        h('span', { class: 'row__status', 'aria-hidden': 'true' })),
      h('section', { class: 'fpanel', id: 'cf-fpanel', 'aria-label': 'Study timer' }));
    li.classList.toggle('is-open', !!CF.settings.focusPanel);
    queueMicrotask(() => CF.focusPaint?.());
    return li;
  }

  // Let's study lives in the Your day bar on the Dashboard and in the slim
  // bar under the top bar elsewhere. One button on the page at a time.
  CF.studyBtnEl = () => document.getElementById('cf-top-bar')?.shadowRoot?.querySelector('[data-study-btn]')
    || document.getElementById('cf-view-switch')?.shadowRoot?.querySelector('[data-study-btn]');
  /* ---------- Important details drawer (Dashboard) ----------
     Slides over the cards; nothing on the page moves. Open state lives only
     for this page view (body.cf-panel-open). */
  const panelOpen = () => document.body.classList.contains('cf-panel-open');
  const panelBtnEl = () => document.getElementById('cf-top-bar')?.shadowRoot?.querySelector('[aria-controls="right-side-wrapper"]');
  function paintPanelBtn() {
    const b = panelBtnEl(); if (!b) return;
    const open = panelOpen();
    const label = open ? 'Hide Important details' : 'Show Important details';
    b.setAttribute('aria-expanded', String(open)); b.setAttribute('aria-label', label); b.title = label;
  }
  function setPanelOpen(open) {
    CF.setBodyClass('cf-panel-open', !!open);
    paintPanelBtn();
  }
  CF.setPanelOpen = setPanelOpen;
  function panelButton() {
    queueMicrotask(paintPanelBtn);
    return h('button', {
      type: 'button',
      class: 'icon-btn panel-btn',
      'aria-controls': 'right-side-wrapper',
      'aria-expanded': String(panelOpen()),
      onclick: () => setPanelOpen(!panelOpen()),
    }, icon('panel', 17));
  }
  document.addEventListener('pointerdown', (e) => {
    if (!panelOpen()) return;
    const path = e.composedPath();
    if (path.includes(document.getElementById('right-side-wrapper'))) return;
    if (path.some((n) => n instanceof Element && n.getAttribute?.('aria-controls') === 'right-side-wrapper')) return;
    if (path.some((n) => n instanceof Element && (n.matches?.('dialog, [popover]') || n.id === 'cf-drawer'))) return;
    setPanelOpen(false);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !panelOpen() || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    setPanelOpen(false);
    panelBtnEl()?.focus();
  });
  CF.on?.('route', () => setPanelOpen(false));

  CF.studyButton = () => studyTopBtn();
  function studyTopBtn() {
    queueMicrotask(() => CF.focusPaint?.());
    const b = h('button', {
      type: 'button',
      class: 'pill-btn focus-row study',
      'data-study-btn': '',
      'aria-haspopup': 'dialog',
      'aria-controls': 'cf-tools',
      'aria-expanded': String(!!CF.settings.focusPanel),
      'aria-label': 'Let’s study',
      title: 'Ambient study sounds and warm light',
      onclick: () => CF.focusSession?.(),
    },
      h('span', { class: 'study__ic', 'aria-hidden': 'true' }, icon('wave', 15)),
      h('span', { class: 'row__label', text: 'Let’s study' }),
      h('span', { class: 'tinds', 'aria-hidden': 'true' },
        h('span', { class: 'tind tind--sound', title: 'Sound' }, icon('wave', 12)),
        h('span', { class: 'tind tind--light', title: 'Warm light' }, icon('lamp', 12)),
        h('span', { class: 'row__status' })));
    b.classList.toggle('is-open', !!CF.settings.focusPanel);
    return b;
  }

  let toolsOutside = null;
  let toolsRO = null;
  function placeTools() {
    const host = document.getElementById('cf-tools');
    if (!host) return;
    host.style.removeProperty('left');
    host.style.removeProperty('bottom');
    const main = document.getElementById('content-wrapper') || document.getElementById('main') || document.getElementById('wrapper');
    const r = main?.getBoundingClientRect();
    if (r && r.width >= 360) host.style.setProperty('--mp-center-x', `${Math.round(r.left + r.width / 2)}px`);
    else host.style.removeProperty('--mp-center-x');
  }
  function renderTools() {
    if (!document.body) return;
    const { host, root } = CF.mountHost('cf-tools', ['styles/shell.css', 'styles/controls.css', 'styles/tools.css'], (el) => document.body.append(el));
    const open = !!CF.settings.focusPanel;
    const mini = !open && !!CF.settings.focusMini;
    host.classList.toggle('is-open', open);
    host.classList.toggle('is-mini', mini);
    if (!root.querySelector('.tools-scrim')) root.prepend(h('div', { class: 'tools-scrim', 'aria-hidden': 'true', onclick: () => CF.save({ focusPanel: false, focusMini: true }) }));
    if (!root.querySelector('.tools-pop')) {
      const timer = focusRow();
      const card = h('div', { class: 'tools-pop', role: 'dialog', 'aria-label': 'Let’s study' },
        h('ul', { class: 'tools-pop__timer' }, timer));
      const bar = h('section', { class: 'mp-mini', 'aria-label': 'Mini sound player' });
      root.append(card, bar);
    } else {
      root.querySelector('[data-row="focus"]')?.classList.toggle('is-open', open);
    }
    CF.focusPaint?.();
    placeTools(); requestAnimationFrame(placeTools);
    if (!toolsRO) {
      const cw = document.getElementById('content-wrapper');
      if (cw) { toolsRO = new ResizeObserver(() => placeTools()); toolsRO.observe(cw); }
    }
    if (!toolsOutside) {
      toolsOutside = (e) => {
        if (!CF.settings.focusPanel) return;
        const path = e.composedPath();
        const inside = path.includes(document.getElementById('cf-tools'))
          || path.some((n) => n instanceof Element && n.matches?.('[data-study-btn], [data-row="tools"] .row'));
        if (e.type === 'keydown') {
          if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[data-cf] dialog[open]')) return;
          if (path.some((n) => n instanceof Element && n.closest?.('.snd__menu'))) return;
          CF.save({ focusPanel: false, focusMini: true });
          CF.studyBtnEl()?.focus();
          return;
        }
        if (!inside) CF.save({ focusPanel: false, focusMini: true });
      };
      document.addEventListener('pointerdown', toolsOutside, true);
      document.addEventListener('keydown', toolsOutside, true);
      addEventListener('resize', placeTools, { passive: true });
    }
  }

  /* ---------- Breadcrumbs, Today's classes & Canvas native crumb tools ---------- */

  function crumbs() {
    const school = { text: schoolName(), href: '/' };
    if (CF.page === 'dashboard') return [school, { text: 'Dashboard' }];
    const items = [...document.querySelectorAll('#breadcrumbs li')].map((li) => {
      const a = li.querySelector('a');
      return { text: (li.querySelector('.ellipsible') || li).textContent.trim(), href: a?.getAttribute('href') || '' };
    }).filter((c) => c.text && !/^(\/|https?:\/\/[^/]+\/?)$/.test(c.href || 'x'));
    if (items.length) {
      return [school, ...items.map((c, i) => ({ ...c, href: i === items.length - 1 ? '' : c.href }))];
    }
    const title = document.title.split(':')[0].trim();
    return [school, { text: title || 'Canvas' }];
  }

  function todayStrip() {
    const t = CF.classes?.today?.();
    if (!t?.any) return h('div', { class: 'today today--empty' });
    const edit = h('button', { type: 'button', class: 'today__edit', 'aria-label': 'Edit my classes', title: 'Edit my classes',
      onclick: () => CF.openSettings?.('classes') }, icon('edit', 13));
    return h('section', { class: 'today', 'aria-label': 'Today’s classes' },
      h('span', { class: 'today__lead' }, h('span', { class: 'today__title', text: 'Today' })),
      t.list.length
        ? h('ul', { class: 'today__list' }, t.list.slice(0, 3).map((c) => h('li', {},
          h(c.courseId ? 'a' : 'div', { class: `cls${c.live ? ' cls--now' : ''}`, href: c.courseId ? `/courses/${c.courseId}` : null,
            title: [c.title, `${c.start}–${c.end}`, c.room, c.prof].filter(Boolean).join(' · ') },
            h('span', { class: 'cls__time', text: c.live ? 'Now' : c.start }),
            h('span', { class: 'cls__title', text: c.title }),
            c.room ? h('span', { class: 'cls__room', text: c.room }) : null,
            !c.live && c.soon ? h('span', { class: 'cls__tag', text: c.soon }) : null))))
        : h('span', { class: 'today__none', text: t.total ? 'Done for today' : 'No classes today' }),
      edit);
  }

  const canvasTools = () => document.querySelector('#wrapper > .ic-app-nav-toggle-and-crumbs .right-of-crumbs');
  const hasTools = (el) => !!el && [...el.children].some((c) => !c.hidden && !c.classList.contains('hidden') && !c.classList.contains('screenreader-only') && c.getBoundingClientRect().width > 0);
  let crumbRO = null;

  // Page gutter: the side margin of the content and the top bar, worked out
  // from how wide the content area is. Wider screens get more room, and it
  // changes when the Important details panel is shown or hidden.
  //   content 1152px (1440 screen + panel) -> 64px, grows 1px per 6px, 44-200px.
  // Laptop widths (content ~950-1100px) get at least 56px; wide screens up to 200px.
  const gutterFor = (w) => Math.round(Math.min(200, Math.max(56, 72 + (w - 1152) / 5)));
  let gutterRO = null;
  let gutterEl = null;
  function watchGutter() {
    const el = document.getElementById('content');
    if (!el || el === gutterEl) return;
    gutterRO?.disconnect();
    gutterEl = el;
    gutterRO = new ResizeObserver(([e]) => {
      if (!document.body?.classList.contains('cf-active')) return;
      // Border box: our own padding change never feeds back into this.
      const w = e.borderBoxSize?.[0]?.inlineSize ?? el.offsetWidth;
      const g = `${gutterFor(w)}px`;
      if (document.body.style.getPropertyValue('--cf-gutter') === g) return;
      document.body.style.setProperty('--cf-gutter', g);
      requestAnimationFrame(() => refitBar?.());
    });
    gutterRO.observe(el);
  }
  CF.on('teardown', () => {
    gutterRO?.disconnect(); gutterRO = null; gutterEl = null;
    document.body?.style.removeProperty('--cf-gutter');
  });

  // Centre the nav on the page: the brand side reserves as much width as
  // the buttons on the right, whenever the bar has room for that.
  let barRO = null;
  let refitBar = null;
  function balanceBar(bar) {
    // The left padding always equals the page gutter, so the logo lines up
    // with the content. To centre the nav, the brand side grows to match the
    // buttons on the right; if the bar is too tight for that, only the right
    // padding gives way (never below 16px).
    const fit = () => {
      const brand = bar.querySelector('.top__brand');
      const acts = bar.querySelector('.top__actions');
      const nav = bar.querySelector('.hnav');
      if (!brand || !acts || !nav || !acts.firstElementChild) return;
      bar.style.paddingRight = '';
      brand.style.minWidth = '';
      const cs = getComputedStyle(bar);
      const gap = parseFloat(cs.columnGap || cs.gap || 0) || 0;
      const box = bar.getBoundingClientRect();
      const need = Math.ceil(acts.lastElementChild.getBoundingClientRect().right - acts.firstElementChild.getBoundingClientRect().left);
      const left = brand.getBoundingClientRect().left - box.left;
      const navW = nav.scrollWidth;
      // Widest right padding that still lets the nav sit at the centre.
      const room = Math.floor((box.width - navW - 2 * gap) / 2 - need);
      let padR = parseFloat(cs.paddingRight);
      if (room < padR) { padR = Math.max(16, room); bar.style.paddingRight = `${padR}px`; }
      if (room < padR) return; // too tight to centre: the nav sits just left of centre
      const brandW = need + padR - left;
      if (brandW >= brand.scrollWidth) brand.style.minWidth = `${brandW}px`;
    };
    refitBar = fit;
    barRO?.disconnect();
    barRO = new ResizeObserver(() => requestAnimationFrame(refitBar));
    barRO.observe(bar);
    requestAnimationFrame(fit);
  }
  const moved = [];
  function moveInto(box, el) {
    if (!el || box.contains(el)) return;
    const mark = document.createComment('cf-moved');
    el.before(mark); moved.push([el, mark]); box.append(el);
  }
  function restoreMoved() {
    for (const [el, mark] of moved.splice(0)) { if (mark.isConnected) mark.replaceWith(el); }
    document.querySelectorAll('.cf-moved-from').forEach((li) => li.classList.remove('cf-moved-from'));
    document.getElementById('cf-page-tools')?.remove();
    CF.setBodyClass('cf-page-tools', false);
  }
  function placeInTitleBar() {
    const end = document.querySelector('#content .header-bar.page-toolbar .page-toolbar-end');
    const ir = document.getElementById('immersive_reader_mount_point');
    const nb = document.getElementById('notebook-link');
    if (!end || (!ir && !nb)) return false;
    let box = document.getElementById('cf-page-tools');
    if (!box) { box = document.createElement('div'); box.id = 'cf-page-tools'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Page tools'); }
    if (box.parentElement !== end) end.prepend(box);
    moveInto(box, ir); moveInto(box, nb);
    nb?.closest('li')?.classList.add('cf-moved-from');
    CF.setBodyClass('cf-page-tools', true);
    return true;
  }
  function placeCanvasTools() {
    if (!CF.active) return;
    const barHost = document.getElementById('cf-top-bar');
    if (barHost) {
      const hgt = Math.round(barHost.getBoundingClientRect().height || 64);
      document.documentElement.style.setProperty('--cf-bar-h', `${hgt}px`);
    }
    if (placeInTitleBar()) { CF.setBodyClass('cf-crumb-tools', false); return; }
    const el = canvasTools();
    const slot = barHost?.shadowRoot?.querySelector('.top__canvas');
    const on = !!slot && hasTools(el);
    CF.setBodyClass('cf-crumb-tools', on);
    if (!slot) return;
    if (!on) { slot.style.width = '0px'; return; }
    slot.style.width = `${Math.ceil(el.scrollWidth)}px`;
    const r = slot.getBoundingClientRect();
    document.documentElement.style.setProperty('--cf-tools-x', `${Math.round(r.left)}px`);
    document.documentElement.style.setProperty('--cf-tools-y', `${Math.round(r.top + r.height / 2)}px`);
    if (!crumbRO) { crumbRO = new ResizeObserver(() => requestAnimationFrame(placeCanvasTools)); }
    crumbRO.disconnect(); crumbRO.observe(el); crumbRO.observe(barHost);
  }
  addEventListener('resize', () => requestAnimationFrame(placeCanvasTools), { passive: true });
  addEventListener('scroll', () => { if (document.body?.classList.contains('cf-crumb-tools')) requestAnimationFrame(placeCanvasTools); }, { passive: true });
  CF.on('teardown', () => { crumbRO?.disconnect(); CF.setBodyClass('cf-crumb-tools', false); restoreMoved(); });

  /* ---------- Render Horizontal Top Bar ---------- */

  function renderTopBar() {
    if (!CF.active || !document.body) return;
    const anchor = document.querySelector('#wrapper > .ic-app-nav-toggle-and-crumbs') || document.getElementById('main');
    if (!anchor) return;
    const { host, root, fresh } = CF.mountHost('cf-top-bar', ['styles/controls.css', 'styles/shell.css'], (el) => anchor.before(el));
    if (!fresh && host.nextElementSibling !== anchor && anchor.parentElement) anchor.before(host);

    const s = CF.settings;
    const wview = CF.widgetDash?.view() || 'none';
    const hasSchedule = CF.page === 'dashboard' && !['widgets', 'editing'].includes(wview);

    // Brand trigger (opens StudyRoom Settings ⌘,)
    const ws = h('button', {
      type: 'button',
      class: 'ws',
      'aria-haspopup': 'dialog',
      'aria-label': 'StudyRoom settings',
      title: `StudyRoom settings (${CF.isMac ? '⌘,' : 'Ctrl+,'})`,
      onclick: () => CF.openSettings?.(),
    },
      appIcon(),
      h('span', { class: 'ws__word' }, 'studyroom', h('span', { class: 'sr-dot', text: '.' })));

    const dark = CF.DARK_THEMES ? CF.DARK_THEMES.has(s.theme) : ['dark', 'oled', 'cozy'].includes(s.theme);
    // One icon button flips light and dark, back to the last theme of each kind.
    const themeLabel = dark ? 'Switch to light mode' : 'Switch to dark mode';
    const themePick = h('button', {
      type: 'button',
      class: 'icon-btn top__theme',
      'aria-label': themeLabel,
      title: themeLabel,
      onclick: () => {
        const cur = CF.settings.theme;
        CF.save(dark
          ? { theme: CF.settings.lastLight || 'light', lastDark: cur }
          : { theme: CF.settings.lastDark || 'dark', lastLight: cur });
      },
    }, icon(dark ? 'sun' : 'moon', 17));

    const settingsBtn = h('button', {
      type: 'button',
      class: 'icon-btn settings-btn',
      'aria-haspopup': 'dialog',
      'aria-label': 'Settings',
      title: `Settings (${CF.isMac ? '⌘,' : 'Ctrl+,'})`,
      onclick: () => CF.openSettings?.(),
    }, icon('gear', 17));

    const customizeBtn = CF.page === 'dashboard' && wview === 'widgets' && CF.widgetsDialog
      ? h('button', {
        type: 'button',
        class: 'pill-btn',
        'data-widgets-btn': '',
        'aria-haspopup': 'dialog',
        title: 'Choose what your dashboard shows',
        onclick: () => CF.widgetsDialog.open(),
      }, icon('grid', 15), h('span', { text: 'Widgets' }))
      : null;

    const schedBtn = hasSchedule ? panelButton() : null;

    const profile = native('global_nav_profile_link');
    const avatarSrc = profile?.querySelector('img')?.getAttribute('src') || data.me?.avatar || '';
    const meName = data.me?.name || profile?.querySelector('.menu-item__text')?.textContent.trim() || 'Account';
    const avatarBtn = h('button', {
      type: 'button',
      class: 'me-btn',
      'aria-haspopup': 'dialog',
      'aria-label': `Account: ${meName}`,
      title: meName,
      onclick: () => profile?.click(),
    }, avatarSrc && !/avatar-50\.png/.test(avatarSrc)
      ? h('img', { src: avatarSrc, alt: '' })
      : (meName[0] || 'M').toUpperCase());

    // Brand and actions take equal shares of the bar, so the nav sits at
    // the true centre of the page. About lives in Settings, not up here.
    const bar = h('header', { class: 'top' },
      h('div', { class: 'top__brand' }, ws),
      buildHorizontalNav(),
      h('div', { class: 'top__actions' }, themePick, settingsBtn, customizeBtn, schedBtn, avatarBtn));

    // Context sub-bar on non-dashboard pages (or whenever native crumb tools exist)
    const showSub = CF.page !== 'dashboard' || hasTools(canvasTools());
    let subBar = null;
    if (showSub) {
      const trail = crumbs();
      const crumbEls = [];
      trail.forEach((c, i) => {
        const last = i === trail.length - 1;
        if (i) crumbEls.push(h('span', { class: 'crumbs__sep', 'aria-hidden': 'true' }, icon('chevron', 12)));
        crumbEls.push(last
          ? h('span', { class: 'crumbs__current', 'aria-current': 'page', text: c.text })
          : h('a', { class: i === 0 ? 'crumbs__desk' : 'crumbs__link', href: c.href || '#', text: c.text }));
      });
      const nativeToggle = document.getElementById('courseMenuToggle') || document.querySelector('.ic-app-course-nav-toggle');
      const menuBtn = nativeToggle
        ? h('button', {
          type: 'button',
          class: 'menu-toggle',
          'aria-label': nativeToggle.getAttribute('aria-label') || 'Course menu',
          title: nativeToggle.getAttribute('title') || 'Show or hide the course menu',
          'aria-expanded': String(!!document.body?.classList.contains('course-menu-expanded')),
          onclick: () => { nativeToggle.click(); setTimeout(renderTopBar, 50); },
        }, icon('menu', 15))
        : null;
      subBar = h('div', { class: 'top__sub' },
        h('div', { class: 'top__lead' }, menuBtn, h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, crumbEls), h('span', { class: 'top__canvas', 'aria-hidden': 'true' })),
        todayStrip(),
        h('div', { class: 'top__subend' }, CF.page !== 'dashboard' ? studyTopBtn() : null));
    }

    const wrap = h('div', { class: 'top-shell' }, bar, subBar);
    root.querySelector('.top-shell')?.remove();
    root.querySelector('.top')?.remove();
    root.append(wrap);
    watchGutter();
    balanceBar(bar);
    CF.paintFocusRow?.();
    renderConflict(root);
    requestAnimationFrame(placeCanvasTools);
  }

  CF.renderTopBar = () => { if (CF.active) renderTopBar(); };
  CF.renderRail = () => { if (CF.active) renderTopBar(); };

  /* ---------- Another Canvas extension is on ---------- */
  const OTHERS = [
    { name: 'Better Canvas', sel: '#bettercanvas-aesthetics, style#darkcss.bettercanvas-darkmode-enabled, [id^="bettercanvas-"], [class*="bettercanvas-"]' },
  ];
  const othersOn = () => OTHERS.filter((o) => document.querySelector(o.sel)).map((o) => o.name);

  function renderConflict(root) {
    const names = othersOn().filter((n) => !(CF.settings.conflictSeen || []).includes(n));
    root.querySelector('.conflict')?.remove();
    if (!names.length) return;
    const list = names.join(' and ');
    const shell = root.querySelector('.top-shell') || root;
    shell.append(h('div', { class: 'conflict', role: 'status' },
      icon('info', 15),
      h('p', { class: 'conflict__text' }, h('strong', { text: `${list} is also on.` }),
        ' Two Canvas extensions changing the same page can clash. For the best result, turn one of them off in Chrome’s Extensions page.'),
      h('button', { type: 'button', class: 'conflict__btn', onclick: () => CF.save({ conflictSeen: [...(CF.settings.conflictSeen || []), ...names] }) }, 'Keep both')));
  }
  for (const ms of [1500, 5000]) setTimeout(() => { const r = document.getElementById('cf-top-bar')?.shadowRoot; if (r && CF.active) renderConflict(r); }, ms);

  /* ---------- Wiring ---------- */

  function renderAll() {
    if (!CF.active) return;
    document.getElementById('cf-rail')?.remove();
    CF.setBodyClass('cf-docked', false);
    renderTopBar();
    renderTools();
  }

  CF.on('apply', () => { renderAll(); loadData(); });
  CF.on('teardown', () => {
    if (toolsOutside) { document.removeEventListener('pointerdown', toolsOutside, true); document.removeEventListener('keydown', toolsOutside, true); removeEventListener('resize', placeTools); toolsOutside = null; }
    toolsRO?.disconnect(); toolsRO = null;
  });
  CF.on('route', () => { renderAll(); });
  CF.on('data', renderAll);

  CF.focusTrigger = () => document.getElementById('cf-top-bar')?.shadowRoot?.querySelector('.settings-btn')?.focus({ preventScroll: true });

  CF.whenBody(() => {
    let q = 0;
    new MutationObserver((muts) => {
      if (q || !CF.active) return;
      if (muts.every((m) => m.target.closest?.('[data-cf]') || m.target.id === 'cf-top-bar')) return;
      q = setTimeout(() => {
        q = 0;
        if (!document.getElementById('cf-top-bar')) { renderAll(); return; }
        const sig = [...document.querySelectorAll('#menu .menu-item__badge, #breadcrumbs li')].map((e) => e.textContent.trim()).join('|');
        if (sig !== lastSig) { lastSig = sig; renderAll(); }
      }, 250);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  let lastSig = '';

  window.addEventListener('keydown', (e) => {
    if (!CF.alive() || e.altKey || !(e.metaKey || e.ctrlKey)) return;
    const comma = CF.active && e.key === ',' && !e.shiftKey;
    const k = e.shiftKey && e.code === 'KeyK';
    if (!comma && !k) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    CF.toggleSettings?.();
  }, true);
})();
