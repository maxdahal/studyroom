// StudyRoom: SPA route scope.
//
// Keeps <body data-canvas-page="..."> in step with Canvas's client-side routing,
// so every stylesheet can scope itself to one kind of page:
//   dashboard  /            course  /courses/:id/...    grades  .../grades
//   inbox      /conversations       calendar  /calendar  other   everything else
//
// Three signals, any one is enough: popstate (back/forward), the pushState /
// replaceState hook in route-hook.js, and a debounced MutationObserver for
// anything else that swaps the page.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.routeScope) return;
  CF.routeScope = true;

  const ATTR = 'data-canvas-page';

  function classify(pathname) {
    const path = pathname.replace(/\/+$/, '') || '/';
    if (path === '/') return 'dashboard';
    if (/^\/(courses\/\d+\/)?grades(\/|$)/.test(path)) return 'grades';
    if (/^\/courses\/\d+(\/|$)/.test(path)) return 'course';
    if (/^\/conversations(\/|$)/.test(path)) return 'inbox';
    if (/^\/calendar(\/|$)/.test(path)) return 'calendar';
    return 'generic';
  }
  CF.classify = classify;

  let lastHref = null;

  function check() {
    const body = document.body;
    if (!body) return;
    if (!CF.active) {
      if (body.hasAttribute(ATTR)) body.removeAttribute(ATTR);
      return;
    }
    const page = classify(location.pathname);
    if (body.getAttribute(ATTR) !== page) body.setAttribute(ATTR, page);
    if (location.href === lastHref && page === CF.page) return;
    lastHref = location.href;
    const changed = page !== CF.page;
    CF.page = page;
    CF.emit('route', page, changed);
  }

  let timer = 0;
  const checkSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(check, 80);
  };

  window.addEventListener('popstate', check);
  window.addEventListener('canvasflow:locationchange', check);

  CF.page = classify(location.pathname);
  CF.on('apply', check);
  CF.on('teardown', () => { lastHref = null; });

  CF.whenBody(() => {
    new MutationObserver(checkSoon).observe(document.body, { childList: true, subtree: true });
  });
})();
