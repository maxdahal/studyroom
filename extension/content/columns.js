// StudyRoom: two columns, one page scroll.
//
// On the dashboard and course pages, the middle column and Canvas's right
// panel are often very different heights. Instead of a scroll box inside
// the right panel (which only scrolls while the pointer is over it), the page
// keeps one normal scroll and each column becomes sticky with
//   top = min(top bar height, window height - column height).
// A short column stays in view; a tall one scrolls until its last line shows,
// then holds. Every part of both columns can still be scrolled into view.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.columns) return;
  CF.columns = true;

  const WIDE = matchMedia('(min-width: 1024px)');
  let cols = [];
  let ro = null;
  let raf = 0;

  function clear() {
    ro?.disconnect(); ro = null;
    for (const el of cols) el.style.removeProperty('--cf-stick-top');
    for (const el of cols) if (!el.getAttribute('style')) el.removeAttribute('style');
    cols = [];
    document.body?.classList.remove('cf-stick-cols');
  }

  function measure() {
    raf = 0;
    const bar = document.getElementById('cf-top-bar')?.getBoundingClientRect().height || 0;
    // Columns are edge to edge (no gap), with or without a background.
    const gap = 0;
    // For CSS that sizes a column to the window (dashboard middle card).
    document.documentElement.style.setProperty('--cf-bar-h', `${Math.round(bar)}px`);
    for (const el of cols) el.style.setProperty('--cf-stick-top', `${Math.round(Math.min(bar + gap, innerHeight - el.offsetHeight - gap))}px`);
  }
  const queue = () => { if (!raf) raf = requestAnimationFrame(measure); };

  function setup() {
    clear();
    // The Dashboard's right panel is a drawer now, so only course pages stick.
    if (!document.body || !CF.active || !WIDE.matches || CF.page !== 'course') return;
    const right = document.getElementById('right-side-wrapper');
    const main = document.getElementById('content-wrapper');
    if (!right || !main || right.parentElement !== main.parentElement) return;
    if (!right.offsetHeight || getComputedStyle(right).display === 'none') return;
    cols = [main, right];
    document.body.classList.add('cf-stick-cols');
    ro = new ResizeObserver(queue);
    cols.forEach((el) => ro.observe(el));
    measure();
  }

  let t = 0;
  const later = () => { clearTimeout(t); t = setTimeout(setup, 120); };
  CF.on('apply', later);
  CF.on('route', later);
  CF.on('teardown', clear);
  addEventListener('resize', queue, { passive: true });
  WIDE.addEventListener('change', later);
  // The panel can show or hide (Hide panel); re-check when other body classes
  // change, ignoring our own class so this doesn't trigger itself.
  let seen = '';
  const sig = () => (document.body?.className || '').replace(/\bcf-stick-cols\b/, '').trim();
  const watch = () => {
    if (!document.body) return;
    new MutationObserver(() => { const s = sig(); if (s !== seen) { seen = s; later(); } })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  };
  if (document.body) { watch(); later(); } else addEventListener('DOMContentLoaded', () => { watch(); later(); }, { once: true });
})();
