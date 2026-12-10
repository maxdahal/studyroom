// StudyRoom: centered non-skippable first-run welcome dialog + 6-step spotlight tour.
//
// On a user's first Dashboard visit (!tourDone), a centered welcome dialog
// reveals 3 plain-English points over ~2 seconds ("No account needed",
// "No data is ever collected", "Turn it off anytime"). Clicking outside never
// closes it; pressing Start tour walks through all 6 controls with Next/Back/Done.
// Returning users can replay the 6-step tour anytime from ⓘ About or Settings.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.tour) return;

  const { h, icon } = CF;

  const TRUST_BEATS = [
    { icon: 'person', title: 'No account needed', sub: 'Open Canvas and start right away.' },
    { icon: 'shield', title: 'No data is ever collected', sub: 'Grades, classes, and activity stay on your computer and are never shared anywhere.' },
    { icon: 'sliders', title: 'Turn it off anytime', sub: 'One switch brings back regular Canvas.' },
  ];

  const STEPS = [
    {
      id: 'settings',
      title: 'Settings & instant OFF switch',
      body: 'Click the gear in the top bar anytime (⌘, or Ctrl+,). Every control lives here, from themes and covers to class times and deadline alerts, and changes save as you make them. You can also flip StudyRoom OFF here to bring back plain Canvas right away.',
      target: () => document.getElementById('cf-top-bar')?.shadowRoot?.querySelector('.settings-btn'),
      prefer: 'bottom',
    },
    {
      id: 'customize',
      title: 'Themes & course covers',
      body: 'A shortcut to Appearance in Settings. Pick from 8 themes, try cover packs, or shuffle course covers and watch them change behind the window.',
      target: () => document.getElementById('cf-view-switch')?.shadowRoot?.querySelector('.tb__btn--cust'),
      prefer: 'bottom',
    },
    {
      id: 'display',
      title: 'Layout, grades & native Canvas',
      body: 'Switch between Gallery, Staggered, Split, and List layouts, blur your grades when studying in public, or open Canvas’s own dashboard menu in the amber section.',
      target: () => document.getElementById('cf-view-switch')?.shadowRoot?.querySelector('.dd[data-k="display"] .tb__btn'),
      prefer: 'bottom',
    },
    {
      id: 'study',
      title: 'Ambient sounds & warm light',
      body: 'Click Let’s study, next to Your day on the Dashboard or under the top bar on other pages, to play 13 built-in study sounds, shrink the player into a small floating bar, or turn on a warm amber light.',
      target: () => CF.studyBtnEl?.(),
      prefer: 'bottom',
    },
    {
      id: 'widgets',
      title: 'Deadlines, calendar & widgets',
      body: 'This button slides out Important details: what is due in 24 hours or this week, your own dates, and + Widgets to pick which boxes show alongside Canvas’s To Do.',
      target: () => document.getElementById('cf-top-bar')?.shadowRoot?.querySelector('[aria-controls="right-side-wrapper"]'),
      prefer: 'bottom',
    },
    {
      id: 'about',
      title: 'Replay this tour anytime',
      body: 'Open Settings whenever you want to take this tour again, read the privacy notes, or send feedback.',
      target: () => document.getElementById('cf-top-bar')?.shadowRoot?.querySelector('.settings-btn'),
      prefer: 'bottom',
    },
  ];

  let active = false;
  let replayMode = false;
  let steps = [];
  let idx = 0;
  let promptTimer = 0;
  let promptKeyHandler = null;
  let reposTimer = 0;
  let keyHandler = null;
  let resizeHandler = null;

  function visibleRect(el) {
    if (!el || !el.isConnected) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return null;
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
    return r;
  }

  function anyDialogOpen() {
    for (const host of document.querySelectorAll('[data-cf]')) {
      if (host.shadowRoot?.querySelector('dialog[open]')) return true;
    }
    return false;
  }

  function promotePopover(el) {
    if (!el?.isConnected || typeof el.showPopover !== 'function') return;
    try {
      if (el.matches(':popover-open')) el.hidePopover();
      el.showPopover();
    } catch {}
  }

  function removePrompt() {
    clearTimeout(promptTimer);
    promptTimer = 0;
    if (promptKeyHandler) { document.removeEventListener('keydown', promptKeyHandler, true); promptKeyHandler = null; }
    const host = document.getElementById('cf-tour-prompt');
    const card = host?.shadowRoot?.querySelector('.tp');
    try { if (card?.matches(':popover-open')) card.hidePopover(); } catch {}
    host?.remove();
  }

  function showPrompt() {
    if (!CF.active || !document.body || active || CF.settings.tourDone) return;
    if (CF.page !== 'dashboard') return;
    if (CF.settings.focusPanel || CF.settings.focusMini) return;
    if (anyDialogOpen()) return;
    if (document.getElementById('cf-tour-prompt')) return;

    const { host, root } = CF.mountHost('cf-tour-prompt', ['styles/tour.css'], (elHost) => document.body.append(elHost));
    root.querySelector('.tp-wrap')?.remove();

    let beat = 0;
    const stage = h('div', { class: 'tp__stage', 'aria-live': 'polite' });
    const dots = TRUST_BEATS.map(() => h('span', { class: 'tp__dot', 'aria-hidden': 'true' }));
    const dotsWrap = h('div', { class: 'tp__dots', 'aria-hidden': 'true' }, dots);

    const backBtn = h('button', {
      type: 'button',
      class: 'tbtn tbtn--ghost tp__back',
      hidden: true,
      onclick: () => { if (beat > 0) showBeat(beat - 1); },
    }, 'Back');

    const primaryBtn = h('button', {
      type: 'button',
      class: 'tbtn tbtn--primary tp__start',
      onclick: () => {
        if (beat < TRUST_BEATS.length - 1) showBeat(beat + 1);
        else start(false);
      },
    }, 'Next');

    function showBeat(i) {
      beat = i;
      const b = TRUST_BEATS[i];
      if (!b || !stage.isConnected) return;
      stage.dataset.beat = String(i);
      stage.replaceChildren(h('div', { class: 'tp__beat' },
        h('span', { class: 'tp__ic', 'aria-hidden': 'true' }, icon(b.icon, 18)),
        h('p', { class: 'tp__label', text: b.title }),
        h('p', { class: 'tp__sub', text: b.sub })));
      dots.forEach((d, j) => d.classList.toggle('is-on', j === i));
      backBtn.hidden = i === 0;
      primaryBtn.textContent = i === TRUST_BEATS.length - 1 ? 'Start tour' : 'Next';
      primaryBtn.focus({ preventScroll: true });
    }

    const card = h('section', {
      class: 'tp',
      popover: 'manual',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'cf-welcome-title',
    },
    h('div', { class: 'tp__head' },
      h('span', { class: 'tp__mark', 'aria-hidden': 'true' }, h('span', { class: 'sr-mark' }, 'sr', h('span', { class: 'sr-dot', text: '.' }))),
      h('h2', { class: 'tp__title', id: 'cf-welcome-title', text: 'Welcome to StudyRoom' })),
    stage,
    h('div', { class: 'tp__foot' },
      dotsWrap,
      h('div', { class: 'tp__btns' }, backBtn, primaryBtn)));

    // Clicking outside the welcome dialog never closes it — gently nudges the card.
    const backdrop = h('div', {
      class: 'tp-backdrop',
      'aria-hidden': 'true',
      onpointerdown: (e) => { e.stopPropagation(); },
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('is-nudge');
        void card.offsetWidth;
        card.classList.add('is-nudge');
        primaryBtn.focus({ preventScroll: true });
      },
    });

    root.append(h('div', { class: 'tp-wrap' }, backdrop, card));

    if (promptKeyHandler) document.removeEventListener('keydown', promptKeyHandler, true);
    promptKeyHandler = (e) => {
      if (!card.isConnected) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (beat < TRUST_BEATS.length - 1) showBeat(beat + 1);
        else start(false);
      } else if (e.key === 'ArrowLeft' && beat > 0) {
        e.preventDefault();
        showBeat(beat - 1);
      }
    };
    document.addEventListener('keydown', promptKeyHandler, true);

    const finishShow = () => {
      if (!card.isConnected) return;
      promotePopover(card);
      showBeat(0);
    };
    if (host.style.visibility === 'hidden') {
      root.querySelector('link')?.addEventListener('load', () => requestAnimationFrame(finishShow), { once: true });
    } else {
      requestAnimationFrame(finishShow);
    }
  }

  function schedulePrompt() {
    clearTimeout(promptTimer);
    if (!CF.active || active || CF.settings.tourDone || CF.page !== 'dashboard') { removePrompt(); return; }
    if (CF.settings.focusPanel || CF.settings.focusMini || anyDialogOpen()) { removePrompt(); return; }
    promptTimer = setTimeout(showPrompt, 500);
  }

  /* ---------- Step-by-Step Spotlight Tour ---------- */

  function stop(markDone = true) {
    active = false;
    replayMode = false;
    clearTimeout(reposTimer);
    if (keyHandler) { document.removeEventListener('keydown', keyHandler, true); keyHandler = null; }
    if (resizeHandler) { removeEventListener('resize', resizeHandler); removeEventListener('scroll', resizeHandler, true); resizeHandler = null; }
    const host = document.getElementById('cf-tour');
    const card = host?.shadowRoot?.querySelector('.tour__card');
    try { if (card?.matches(':popover-open')) card.hidePopover(); } catch {}
    host?.remove();
    if (markDone && !CF.settings.tourDone) CF.save({ tourDone: true });
  }

  function placeCard(card, rect, prefer) {
    const pad = 14;
    const vw = innerWidth;
    const vh = innerHeight;
    const cw = Math.min(340, card.offsetWidth || 340);
    const ch = Math.min(320, card.offsetHeight || 190);

    let top = 0;
    let left = 0;
    if (!rect) {
      left = Math.round((vw - cw) / 2);
      top = Math.round((vh - ch) / 2);
    } else if (prefer === 'right' && rect.right + pad + cw <= vw - 16) {
      left = rect.right + pad;
      top = rect.top + (rect.height - ch) / 2;
    } else if (prefer === 'left' && rect.left - pad - cw >= 16) {
      left = rect.left - pad - cw;
      top = rect.top + (rect.height - ch) / 2;
    } else if (prefer === 'bottom' && rect.bottom + pad + ch <= vh - 16) {
      top = rect.bottom + pad;
      left = rect.left + (rect.width - cw) / 2;
    } else if (rect.top - pad - ch >= 16) {
      top = rect.top - pad - ch;
      left = rect.left + (rect.width - cw) / 2;
    } else {
      top = Math.min(vh - ch - 16, rect.bottom + pad);
      left = rect.left + (rect.width - cw) / 2;
    }

    left = Math.max(16, Math.min(vw - cw - 16, Math.round(left)));
    top = Math.max(16, Math.min(vh - ch - 16, Math.round(top)));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  }

  function renderStep() {
    if (!active || !steps.length) { stop(true); return; }
    const step = steps[idx];
    const el = step.target?.();
    if (el && el.scrollIntoView) {
      const r0 = el.getBoundingClientRect();
      if (r0.top < 0 || r0.bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    const rect = visibleRect(el);
    const { host, root } = CF.mountHost('cf-tour', ['styles/tour.css'], (elHost) => document.body.append(elHost));
    const prevCard = root.querySelector('.tour__card');
    try { if (prevCard?.matches(':popover-open')) prevCard.hidePopover(); } catch {}
    root.querySelector('.tour')?.remove();

    const spot = h('div', { class: `tour__spot${rect ? '' : ' is-center'}`, 'aria-hidden': 'true' });
    if (rect) {
      const p = 6;
      spot.style.left = `${Math.max(4, Math.round(rect.left - p))}px`;
      spot.style.top = `${Math.max(4, Math.round(rect.top - p))}px`;
      spot.style.width = `${Math.round(rect.width + p * 2)}px`;
      spot.style.height = `${Math.round(rect.height + p * 2)}px`;
    }

    const last = idx === steps.length - 1;
    const dots = h('div', { class: 'tour__dots', 'aria-hidden': 'true' },
      steps.map((_, i) => h('span', { class: `tour__dot${i === idx ? ' is-on' : ''}` })));

    const backBtn = idx > 0
      ? h('button', { type: 'button', class: 'tbtn tbtn--ghost', onclick: () => { idx--; renderStep(); } }, 'Back')
      : null;
    const nextBtn = h('button', {
      type: 'button',
      class: 'tbtn tbtn--primary',
      onclick: () => { if (last) stop(true); else { idx++; renderStep(); } },
    }, last ? 'Done' : 'Next');

    // First-run tour walks through all 6 steps; replay allows closing early with ×.
    const closeBtn = replayMode
      ? h('button', { type: 'button', class: 'tp__x', 'aria-label': 'Close tour', title: 'Close tour', onclick: () => stop(true) }, icon('close', 14))
      : null;

    const card = h('section', {
      class: 'tour__card',
      popover: 'manual',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'cf-tour-title',
      'data-step': step.id,
    },
    h('div', { class: 'tour__top' },
      h('span', { class: 'tour__count', text: `Step ${idx + 1} of ${steps.length}` }),
      closeBtn),
    h('h3', { class: 'tour__title', id: 'cf-tour-title', text: step.title }),
    h('p', { class: 'tour__body', text: step.body }),
    h('div', { class: 'tour__foot' },
      dots,
      h('div', { class: 'tour__btns' }, backBtn, nextBtn)));

    // Clicking outside the tour card never quits — gently nudges the card.
    const block = h('div', {
      class: 'tour__block',
      'aria-hidden': 'true',
      onpointerdown: (e) => { e.stopPropagation(); },
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('is-nudge');
        void card.offsetWidth;
        card.classList.add('is-nudge');
        nextBtn.focus({ preventScroll: true });
      },
    });

    const wrap = h('div', { class: 'tour' }, block, spot, card);
    root.append(wrap);

    const finish = () => {
      if (!active || !card.isConnected) return;
      promotePopover(card);
      placeCard(card, rect, step.prefer);
      nextBtn.focus({ preventScroll: true });
    };
    if (host.style.visibility === 'hidden') {
      root.querySelector('link')?.addEventListener('load', () => requestAnimationFrame(finish), { once: true });
    }
    requestAnimationFrame(finish);
  }

  function start(isReplay = !!CF.settings.tourDone) {
    if (!CF.active || !document.body) return;
    removePrompt();
    if (active) stop(false);
    for (const id of ['cf-about', 'cf-settings', 'cf-widgets']) {
      const dlg = document.getElementById(id)?.shadowRoot?.querySelector('dialog[open]');
      if (dlg) try { dlg.close(); } catch {}
    }
    if (CF.settings.focusPanel) CF.save({ focusPanel: false });

    const available = STEPS.filter((s) => !!visibleRect(s.target?.()));
    if (!available.length) return;

    steps = available;
    idx = 0;
    active = true;
    replayMode = !!isReplay;

    if (keyHandler) document.removeEventListener('keydown', keyHandler, true);
    keyHandler = (e) => {
      if (!active) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); if (idx < steps.length - 1) { idx++; renderStep(); } else stop(true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (idx > 0) { idx--; renderStep(); } }
    };
    document.addEventListener('keydown', keyHandler, true);

    if (resizeHandler) { removeEventListener('resize', resizeHandler); removeEventListener('scroll', resizeHandler, true); }
    resizeHandler = () => {
      clearTimeout(reposTimer);
      reposTimer = setTimeout(() => { if (active) renderStep(); }, 60);
    };
    addEventListener('resize', resizeHandler, { passive: true });
    addEventListener('scroll', resizeHandler, { passive: true, capture: true });

    renderStep();
  }

  CF.tour = { start, stop, hidePrompt: removePrompt, isActive: () => active };
  CF.startTour = () => start(true);

  CF.on('apply', () => {
    if (!CF.active) { stop(false); removePrompt(); return; }
    if (CF.settings.focusPanel || CF.settings.focusMini) removePrompt();
    else schedulePrompt();
  });
  CF.on('route', () => {
    if (active) stop(false);
    schedulePrompt();
  });
  CF.on('teardown', () => {
    stop(false);
    removePrompt();
  });
})();
