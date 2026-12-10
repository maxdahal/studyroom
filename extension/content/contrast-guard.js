// StudyRoom: contrast guard (dark themes only).
//
// Canvas is a mix of old Rails pages and InstUI React components that hard-code
// white panels and dark grey text in hashed class names (css-1h9ve5h-…). CSS
// can't find those reliably, so after the page settles this looks at what is
// actually rendered:
//   1. Neutral light surfaces (white / light grey, not colored) get
//      data-cf-surface → painted as a dark card.
//   2. Text that ends up below 3:1 contrast against the surface it sits on
//      gets data-cf-ink (or data-cf-ink="link" for links) → lifted to the
//      theme's text color.
// Colored things (buttons, badges, highlights, images) are never touched.
// Only attributes are added; teardown removes every one of them, so OFF still
// leaves <body> byte-identical to plain Canvas.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.contrastGuard) return;
  CF.contrastGuard = true;

  const SKIP = new Set(['IMG', 'SVG', 'svg', 'PATH', 'path', 'VIDEO', 'CANVAS', 'IFRAME', 'PICTURE', 'SOURCE', 'SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'BR', 'HR', 'OPTION']);
  const ATTRS = ['data-cf-surface', 'data-cf-ink'];

  const parse = (c) => {
    const m = c && c.match(/[\d.]+/g);
    if (!m) return null;
    return { r: +m[0], g: +m[1], b: +m[2], a: m[3] == null ? 1 : +m[3] };
  };
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const neutralLight = (c) => c && c.a > 0.6 && lum(c) > 0.7 && Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) <= 24;

  const ownText = (el) => {
    for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    return false;
  };

  function candidates() {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
      acceptNode(el) {
        if (el.hasAttribute('data-cf') || SKIP.has(el.tagName)) return NodeFilter.FILTER_REJECT;
        if (el.id === 'cf-rail' || el.classList.contains('ic-app-header')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n);
    return out;
  }

  let running = false;

  function sweep() {
    if (!CF.active || !document.body?.classList.contains('cf-dark') || running) return;
    running = true;
    try {
      const els = candidates();

      // Pass 1: read every background, then write (one style recalc).
      const surfaces = [];
      for (const el of els) {
        if (el.hasAttribute('data-cf-surface')) continue;
        const bg = parse(getComputedStyle(el).backgroundColor);
        if (neutralLight(bg)) surfaces.push(el);
      }
      for (const el of surfaces) el.setAttribute('data-cf-surface', '');

      // Pass 2: text contrast against the nearest painted ancestor.
      const bgCache = new Map();
      const pageBg = parse(getComputedStyle(document.body).backgroundColor) || { r: 9, g: 9, b: 11, a: 1 };
      const bgOf = (el) => {
        const chain = [];
        let cur = el;
        let found = null;
        while (cur && cur.nodeType === 1) {
          if (bgCache.has(cur)) { found = bgCache.get(cur); break; }
          chain.push(cur);
          const c = parse(getComputedStyle(cur).backgroundColor);
          if (c && c.a > 0.6) { found = c; break; }
          cur = cur.parentElement;
        }
        found ||= pageBg;
        for (const c of chain) bgCache.set(c, found);
        return found;
      };
      const inks = [];
      for (const el of els) {
        if (el.hasAttribute('data-cf-ink') || !ownText(el)) continue;
        const s = getComputedStyle(el);
        if (s.visibility === 'hidden' || s.display === 'none') continue;
        const fg = parse(s.color);
        if (!fg || fg.a < 0.2) continue;
        const bg = bgOf(el);
        if (lum(bg) > 0.4) continue;            // text on a light/colored chip: leave it
        if (ratio(fg, bg) >= 3) continue;       // already readable
        inks.push([el, el.closest('a') ? 'link' : '']);
      }
      for (const [el, kind] of inks) el.setAttribute('data-cf-ink', kind);
    } finally {
      running = false;
    }
  }

  function clear() {
    for (const a of ATTRS) document.querySelectorAll(`[${a}]`).forEach((el) => el.removeAttribute(a));
  }

  // Throttled: at most one sweep per 700ms, run when the browser is idle.
  let timer = 0;
  let last = 0;
  function schedule() {
    if (timer || !CF.active) return;
    const wait = Math.max(120, 700 - (Date.now() - last));
    timer = setTimeout(() => {
      (window.requestIdleCallback || ((f) => f()))(() => {
        timer = 0;
        last = Date.now();
        sweep();
      }, { timeout: 800 });
    }, wait);
  }

  CF.on('apply', () => {
    if (!document.body?.classList.contains('cf-dark')) { clear(); return; }
    schedule();
  });
  CF.on('route', schedule);
  CF.on('teardown', () => { clearTimeout(timer); timer = 0; clear(); });

  CF.whenBody(() => {
    new MutationObserver((muts) => {
      if (!CF.active) return;
      for (const m of muts) {
        if (m.addedNodes.length && !(m.target.closest?.('[data-cf]'))) { schedule(); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });

  CF.contrast = { sweep, clear };
})();
