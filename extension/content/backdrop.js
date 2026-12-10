// StudyRoom: background picture layer removed for clean, shadcn-consistent
// neutral surfaces. Keeps a lightweight cleanup hook so any stored backdrop
// from earlier versions is cleared cleanly on load and teardown.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.backdrops) return;

  function clear() {
    document.getElementById('cf-backdrop-style')?.remove();
    CF.setBodyClass('cf-has-backdrop', false);
  }

  CF.backdrops = { GRADIENTS: [], PHOTOS: [], photoUrl: () => '' };
  CF.on('apply', clear);
  CF.on('teardown', clear);
})();
