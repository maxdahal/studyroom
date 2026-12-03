(() => {
  'use strict';

  // Update these two links before publishing to Chrome Web Store:
  const CONFIG = {
    CHROME_STORE_URL: '', // e.g. 'https://chromewebstore.google.com/detail/studyroom-for-canvas/<id>'
    COFFEE_URL: 'https://buymeacoffee.com/',
  };

  const SHOTS = {
    'dash-light': { src: 'assets/shots/dash-light.png', url: 'canvas.instructure.com · Dashboard (Light)', alt: 'StudyRoom light mode Canvas dashboard' },
    'dash-dark': { src: 'assets/shots/dash-dark.png', url: 'canvas.instructure.com · Dashboard (Dark)', alt: 'StudyRoom dark mode Canvas dashboard' },
    stickers: { src: 'assets/shots/customize-stickers.png', url: 'Customize · Cover Art & Mix-and-match Stickers', alt: 'StudyRoom cover art and multi-select stickers' },
    themes: { src: 'assets/shots/dark-theme-0.png', url: 'Settings · 8 Themes, Accent & Fonts', alt: 'StudyRoom Themes and Fonts settings' },
    schedule: { src: 'assets/shots/dark-schedule-0.png', url: 'Settings · Personal Dates & Reminders', alt: 'StudyRoom Classes and Schedule settings' },
  };

  const SUN_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
  const MOON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';

  // Wire Install + Coffee links from CONFIG.
  const installNote = document.getElementById('install-note');
  for (const el of document.querySelectorAll('[data-install]')) {
    if (CONFIG.CHROME_STORE_URL) {
      el.href = CONFIG.CHROME_STORE_URL;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
    } else {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        if (location.hash !== '#/' && location.hash !== '') location.hash = '#/';
        if (installNote) {
          installNote.textContent = 'Chrome Web Store listing coming soon. Works on instructure.com and self-hosted school Canvas sites.';
          installNote.style.color = 'var(--ink)';
        }
      });
    }
  }
  for (const el of document.querySelectorAll('[data-coffee]')) {
    el.href = CONFIG.COFFEE_URL;
  }

  // Interactive Screenshot Stage
  const stageImg = document.getElementById('stage-img');
  const stageUrl = document.getElementById('stage-url');
  const stageTabs = [...document.querySelectorAll('.stage__tab')];
  function setShot(key) {
    const info = SHOTS[key] || SHOTS['dash-light'];
    if (stageImg) { stageImg.src = info.src; stageImg.alt = info.alt; }
    if (stageUrl) stageUrl.textContent = info.url;
    stageTabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.shot === key)));
  }
  stageTabs.forEach((b) => b.addEventListener('click', () => setShot(b.dataset.shot)));

  // Theme Toggle (defaults to airy light stone; switches cleanly to dark)
  const themeBtn = document.getElementById('theme-toggle');
  function paintTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    if (themeBtn) {
      themeBtn.innerHTML = dark ? SUN_SVG : MOON_SVG;
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#141413' : '#eceae3');
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('sr-theme', next); } catch {}
      paintTheme();
      const curTab = stageTabs.find((b) => b.getAttribute('aria-selected') === 'true')?.dataset.shot;
      if (curTab === 'dash-dark' || curTab === 'dash-light') setShot(next === 'dark' ? 'dash-dark' : 'dash-light');
    });
  }
  paintTheme();
  setShot(document.documentElement.dataset.theme === 'dark' ? 'dash-dark' : 'dash-light');

  // Hash SPA Router (#/, #/privacy, #/legal)
  const views = [...document.querySelectorAll('.view[data-view]')];
  const navLinks = [...document.querySelectorAll('.nav__link[data-route]')];
  const TITLES = {
    home: 'StudyRoom for Canvas | A calmer Canvas for every semester',
    privacy: 'Privacy Policy | StudyRoom for Canvas',
    legal: 'Legal Notice & Attribution | StudyRoom for Canvas',
  };

  function route() {
    const raw = (location.hash || '#/').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    const target = raw === 'privacy' ? 'privacy' : raw === 'legal' ? 'legal' : 'home';
    views.forEach((v) => { v.hidden = v.dataset.view !== target; });
    navLinks.forEach((a) => {
      if (a.dataset.route === target) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = TITLES[target];
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  addEventListener('hashchange', route);
  route();
})();
