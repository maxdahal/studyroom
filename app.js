(() => {
  'use strict';

  // Update these two links when ready:
  const CONFIG = {
    CHROME_STORE_URL: '', // e.g. 'https://chromewebstore.google.com/detail/studyroom-for-canvas/<id>'
    COFFEE_URL: '',       // e.g. 'https://buymeacoffee.com/<your-handle>'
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
        requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      });
    }
  }
  for (const el of document.querySelectorAll('[data-coffee]')) {
    if (CONFIG.COFFEE_URL) el.href = CONFIG.COFFEE_URL;
    else el.hidden = true;
  }

  // Hero Carousel
  const track = document.getElementById('carousel-track');
  const slides = track ? [...track.querySelectorAll('.carousel__slide')] : [];
  const dotsWrap = document.getElementById('carousel-dots');
  const countEl = document.getElementById('carousel-count');
  const captionEl = document.getElementById('carousel-caption');
  const prevBtn = document.getElementById('carousel-prev');
  const nextBtn = document.getElementById('carousel-next');

  let slideIdx = 0;
  const dots = [];

  if (dotsWrap && slides.length) {
    slides.forEach((_, i) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'carousel__dot';
      d.setAttribute('aria-label', `Go to slide ${i + 1}`);
      d.addEventListener('click', () => goTo(i));
      dotsWrap.appendChild(d);
      dots.push(d);
    });
  }

  function goTo(i) {
    if (!slides.length || !track) return;
    slideIdx = ((i % slides.length) + slides.length) % slides.length;
    track.style.transform = `translate3d(-${slideIdx * 100}%, 0, 0)`;
    if (countEl) countEl.textContent = `${slideIdx + 1} / ${slides.length}`;
    const btn = slides[slideIdx].querySelector('[data-zoom]');
    if (captionEl) captionEl.textContent = btn?.dataset.label || '';
    dots.forEach((d, idx) => d.setAttribute('aria-current', String(idx === slideIdx)));
  }

  if (prevBtn) prevBtn.addEventListener('click', () => goTo(slideIdx - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goTo(slideIdx + 1));

  // Touch swipe on hero carousel
  if (track) {
    let startX = 0;
    track.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) goTo(slideIdx + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  // Fullscreen Lightbox Viewer (works on every clickable image across the page)
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbTitle = document.getElementById('lightbox-title');
  const lbCount = document.getElementById('lightbox-count');
  const lbClose = document.getElementById('lightbox-close');
  const lbPrev = document.getElementById('lightbox-prev');
  const lbNext = document.getElementById('lightbox-next');

  // Collect unique images in page order so users can browse cleanly without duplicates.
  const zoomTriggers = [...document.querySelectorAll('[data-zoom]')];
  const uniqueShots = [];
  const srcToIdx = new Map();
  zoomTriggers.forEach((btn) => {
    const img = btn.querySelector('img');
    if (!img) return;
    const src = img.getAttribute('src');
    if (!srcToIdx.has(src)) {
      srcToIdx.set(src, uniqueShots.length);
      uniqueShots.push({ src, alt: img.alt || '', label: btn.dataset.label || img.alt || '' });
    }
    btn.addEventListener('click', () => openLightbox(srcToIdx.get(src), btn));
  });

  let lbIdx = 0;
  let lastTrigger = null;

  function renderLightbox() {
    const item = uniqueShots[lbIdx];
    if (!item || !lbImg) return;
    lbImg.src = item.src;
    lbImg.alt = item.alt;
    if (lbTitle) lbTitle.textContent = item.label;
    if (lbCount) lbCount.textContent = `${lbIdx + 1} / ${uniqueShots.length}`;
  }

  function openLightbox(idx, trigger) {
    if (!lightbox || !uniqueShots.length) return;
    lbIdx = ((idx % uniqueShots.length) + uniqueShots.length) % uniqueShots.length;
    lastTrigger = trigger || null;
    renderLightbox();
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lbClose) lbClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  }

  function stepLightbox(delta) {
    lbIdx = ((lbIdx + delta) % uniqueShots.length + uniqueShots.length) % uniqueShots.length;
    renderLightbox();
  }

  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', () => stepLightbox(-1));
  if (lbNext) lbNext.addEventListener('click', () => stepLightbox(1));
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.classList.contains('lightbox__stage') || e.target.classList.contains('lightbox__img-wrap')) {
        closeLightbox();
      }
    });
  }
  addEventListener('keydown', (e) => {
    if (lightbox && !lightbox.hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
    }
  });

  // Theme Toggle (syncs both desktop sidebar and mobile topbar toggles)
  const themeBtns = [document.getElementById('theme-toggle'), document.getElementById('theme-toggle-mobile')].filter(Boolean);
  function paintTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    for (const b of themeBtns) {
      b.innerHTML = dark ? SUN_SVG : MOON_SVG;
      b.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#1c1c1e' : '#ffffff');
  }
  for (const b of themeBtns) {
    b.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('sr-theme', next); } catch {}
      paintTheme();
      if (slideIdx === 0 || slideIdx === 1) goTo(next === 'dark' ? 1 : 0);
    });
  }
  paintTheme();
  goTo(document.documentElement.dataset.theme === 'dark' ? 1 : 0);

  // Hash SPA Router (#/, #/?s=palettes, #/feedback, #/privacy, #/legal)
  const views = [...document.querySelectorAll('.view[data-view]')];
  const navLinks = [...document.querySelectorAll('[data-route]')];
  const jumpLinks = [...document.querySelectorAll('[data-jump]')];
  const crumbCur = document.getElementById('crumb-cur');
  const TITLES = {
    home: 'StudyRoom for Canvas | A calmer Canvas for every semester',
    feedback: 'Feedback & Bug Reports | StudyRoom for Canvas',
    privacy: 'Privacy Policy | StudyRoom for Canvas',
    legal: 'Legal Notice & Attribution | StudyRoom for Canvas',
  };
  const CRUMBS = {
    home: 'Overview',
    palettes: 'Themes & covers',
    tools: 'Study tools',
    feedback: 'Feedback & Bug Reports',
    privacy: 'Privacy Policy',
    legal: 'Legal Notice',
  };

  // Embedded Tally Feedback Form (lazy-loads auto-resize script only on #/feedback)
  let tallyLoaded = false;
  function mountTally(queryPart) {
    const frame = document.getElementById('tally-frame');
    if (!frame) return;
    const qs = new URLSearchParams(queryPart || '');
    const ver = (qs.get('v') || '').trim().slice(0, 32);
    const base = frame.dataset.tallyBase || 'https://tally.so/embed/bZxEAo?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1';
    const nextUrl = ver ? `${base}&v=${encodeURIComponent(ver)}` : base;
    const directLink = document.getElementById('fb-direct-link');
    if (directLink) {
      directLink.href = ver ? `https://tally.so/r/bZxEAo?v=${encodeURIComponent(ver)}` : 'https://tally.so/r/bZxEAo';
    }
    const changed = frame.getAttribute('data-tally-src') !== nextUrl;
    if (changed) {
      frame.setAttribute('data-tally-src', nextUrl);
      frame.src = nextUrl;
    }
    if (!tallyLoaded) {
      tallyLoaded = true;
      const s = document.createElement('script');
      s.src = 'https://tally.so/widgets/embed.js';
      s.async = true;
      s.onload = () => { if (typeof window.Tally !== 'undefined') window.Tally.loadEmbeds(); };
      document.body.appendChild(s);
    } else if (typeof window.Tally !== 'undefined') {
      window.Tally.loadEmbeds();
    }
  }

  let currentView = '';
  let currentSect = '';
  let scrollLockUntil = 0;
  const homeSections = ['palettes', 'tools']
    .map((id) => ({ id, el: document.getElementById(id) }))
    .filter((s) => s.el);

  function lockScrollSpy(ms = 750) {
    scrollLockUntil = Date.now() + ms;
  }

  function unlockScrollSpy() {
    scrollLockUntil = 0;
  }

  function scrollToSection(sect, smooth = true) {
    const sectEl = sect ? document.getElementById(sect) : null;
    if (smooth) lockScrollSpy(750);
    else unlockScrollSpy();
    if (sectEl) {
      requestAnimationFrame(() => {
        sectEl.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'instant' });
    }
  }

  function setActiveNav(target, sect) {
    const hasJump = target === 'home' && Boolean(sect && jumpLinks.some((a) => a.dataset.jump === sect));
    currentSect = hasJump ? sect : '';
    navLinks.forEach((a) => {
      if (!hasJump && a.dataset.route === target) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    jumpLinks.forEach((a) => {
      if (hasJump && a.dataset.jump === sect) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (crumbCur) crumbCur.textContent = (hasJump && CRUMBS[sect]) || CRUMBS[target];
  }

  function syncNavOnScroll() {
    if (currentView !== 'home' || !homeSections.length) return;
    if (Date.now() < scrollLockUntil) return;

    let nextSect = '';
    const y = window.scrollY;
    const atBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 24;

    if (atBottom && y > 40) {
      nextSect = homeSections[homeSections.length - 1].id;
    } else if (y > 40) {
      const triggerY = Math.min(200, Math.max(96, window.innerHeight * 0.25));
      for (const s of homeSections) {
        if (s.el.getBoundingClientRect().top <= triggerY) nextSect = s.id;
      }
    }

    if (nextSect !== currentSect) setActiveNav('home', nextSect);
  }

  let scrollRaf = 0;
  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      syncNavOnScroll();
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  addEventListener('scrollend', () => {
    if (scrollLockUntil) {
      unlockScrollSpy();
      syncNavOnScroll();
    }
  }, { passive: true });
  addEventListener('wheel', unlockScrollSpy, { passive: true });
  addEventListener('touchstart', unlockScrollSpy, { passive: true });

  function route(isInitial = false) {
    const hash = location.hash || '#/';
    const [pathPart, queryPart = ''] = hash.replace(/^#\/?/, '').split('?');
    const raw = pathPart.toLowerCase();
    const target = raw === 'privacy' ? 'privacy' : raw === 'legal' ? 'legal' : raw === 'feedback' ? 'feedback' : 'home';
    const qs = new URLSearchParams(queryPart);
    const sect = target === 'home' ? qs.get('s') : '';
    const viewChanged = currentView !== target;
    currentView = target;
    views.forEach((v) => { v.hidden = v.dataset.view !== target; });
    setActiveNav(target, sect);
    document.title = TITLES[target];
    if (target === 'feedback') mountTally(queryPart);
    scrollToSection(sect, !isInitial && !viewChanged);
  }

  // Handle clicks even when the URL hash hasn't changed (e.g. clicking the same jump link again)
  jumpLinks.forEach((a) => {
    a.addEventListener('click', (e) => {
      const sect = a.dataset.jump;
      const expected = `#/?s=${sect}`;
      if (location.hash === expected) {
        e.preventDefault();
        setActiveNav('home', sect);
        scrollToSection(sect, true);
      }
    });
  });
  navLinks.forEach((a) => {
    if (a.dataset.route !== 'home') return;
    a.addEventListener('click', (e) => {
      if (location.hash === '#/' || location.hash === '') {
        e.preventDefault();
        setActiveNav('home', '');
        scrollToSection('', true);
      }
    });
  });

  addEventListener('hashchange', () => route(false));
  route(true);
})();
