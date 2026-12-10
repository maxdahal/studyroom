// StudyRoom: history hook. Runs in the PAGE's JavaScript world.
//
// Canvas routes client-side with history.pushState/replaceState. Content scripts
// live in an isolated world and can't see those calls, so this wraps them here and
// announces each change with a DOM event that route-scope.js listens for.
// The originals are called unchanged and their return values passed through.

(() => {
  if (window.__canvasFlowHistoryHook) return;
  Object.defineProperty(window, '__canvasFlowHistoryHook', { value: true });

  const announce = () => window.dispatchEvent(new Event('canvasflow:locationchange'));

  for (const method of ['pushState', 'replaceState']) {
    const original = history[method];
    if (typeof original !== 'function') continue;
    history[method] = function (...args) {
      const result = original.apply(this, args);
      announce();
      return result;
    };
  }
})();
