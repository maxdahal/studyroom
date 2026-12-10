// StudyRoom: make room for Canvas's own notices at the top of the window.
//
// Canvas shows messages ("Saved", errors, maintenance notices) in
// #flash_message_holder, pinned to the top of the window over everything.
// We never restyle them. While one is showing, we measure how tall it is and
// move our menu, top bar and the page down by that much (--cf-notice-h), so
// the notice sits above StudyRoom instead of blending into it.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.canvasNotices) return;
  CF.canvasNotices = true;

  const IDS = ['flash_message_holder', 'instructure_ajax_error_box'];
  let last = -1;
  let raf = 0;
  const ro = new ResizeObserver(() => queue());
  const watched = new Set();

  function measure() {
    raf = 0;
    let h = 0;
    if (CF.active) {
      for (const id of IDS) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (!watched.has(el)) { watched.add(el); ro.observe(el); mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); }
        // Only notices anchored to the top edge push the page down.
        for (const child of el.querySelectorAll(':scope > *, :scope > * > *')) {
          const r = child.getBoundingClientRect();
          if (r.height > 0 && r.width > 0 && r.top < 80 && getComputedStyle(child).visibility !== 'hidden') h = Math.max(h, r.bottom);
        }
      }
    }
    h = Math.ceil(h);
    if (h === last) return;
    last = h;
    const root = document.documentElement;
    if (h) { root.style.setProperty('--cf-notice-h', `${h}px`); CF.setBodyClass('cf-has-notice', true); }
    else { root.style.removeProperty('--cf-notice-h'); CF.setBodyClass('cf-has-notice', false); }
  }
  const queue = () => { if (!raf) raf = requestAnimationFrame(measure); };
  const mo = new MutationObserver(queue);

  // The holders are created by Canvas, sometimes after we start.
  const bodyMo = new MutationObserver(queue);
  const start = () => { bodyMo.observe(document.body, { childList: true }); queue(); };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start, { once: true });
  addEventListener('resize', queue, { passive: true });
  CF.on('apply', queue);
  CF.on('route', queue);
  CF.on('teardown', () => { last = -1; document.documentElement.style.removeProperty('--cf-notice-h'); CF.setBodyClass('cf-has-notice', false); });
})();
