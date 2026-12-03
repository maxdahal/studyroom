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

  // Theme Toggle (defaults to airy light stone; syncs carousel to dark/light dashboard if on slide 0 or 1)
  const themeBtn = document.getElementById('theme-toggle');
  function paintTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    if (themeBtn) {
      themeBtn.innerHTML = dark ? SUN_SVG : MOON_SVG;
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0d1017' : '#f7f8fa');
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('sr-theme', next); } catch {}
      paintTheme();
      if (slideIdx === 0 || slideIdx === 1) goTo(next === 'dark' ? 1 : 0);
    });
  }
  paintTheme();
  goTo(document.documentElement.dataset.theme === 'dark' ? 1 : 0);

  // Hash SPA Router (#/, #/feedback, #/privacy, #/legal)
  const views = [...document.querySelectorAll('.view[data-view]')];
  const navLinks = [...document.querySelectorAll('.nav__link[data-route]')];
  const TITLES = {
    home: 'StudyRoom for Canvas | A calmer Canvas for every semester',
    feedback: 'Feedback & Bug Reports | StudyRoom for Canvas',
    privacy: 'Privacy Policy | StudyRoom for Canvas',
    legal: 'Legal Notice & Attribution | StudyRoom for Canvas',
  };

  function route() {
    const hash = location.hash || '#/';
    const [pathPart, queryPart = ''] = hash.replace(/^#\/?/, '').split('?');
    const raw = pathPart.toLowerCase();
    const target = raw === 'privacy' ? 'privacy' : raw === 'legal' ? 'legal' : raw === 'feedback' ? 'feedback' : 'home';
    views.forEach((v) => { v.hidden = v.dataset.view !== target; });
    navLinks.forEach((a) => {
      if (a.dataset.route === target) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = TITLES[target];
    if (target === 'feedback' && queryPart) {
      const qs = new URLSearchParams(queryPart);
      const vInput = document.getElementById('fb-version');
      if (vInput && !vInput.value && qs.get('v')) vInput.value = qs.get('v').slice(0, 32);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  addEventListener('hashchange', route);
  route();

  // Bug Report & Feedback Form (email, GitHub Issue, or clipboard copy — zero server tracking)
  const fbForm = document.getElementById('feedback-form');
  const fbSummary = document.getElementById('fb-summary');
  const fbDetails = document.getElementById('fb-details');
  const fbPage = document.getElementById('fb-page');
  const fbVersion = document.getElementById('fb-version');
  const fbStatus = document.getElementById('fb-status');
  const fbGithub = document.getElementById('fb-github');
  const fbCopy = document.getElementById('fb-copy');

  function buildReport() {
    const kind = fbForm?.querySelector('input[name="fb-kind"]:checked')?.value || 'Feedback';
    const summary = (fbSummary?.value || '').trim();
    const details = (fbDetails?.value || '').trim();
    if (!summary || !details) {
      if (fbStatus) fbStatus.textContent = 'Please add both a short summary and details before sending.';
      (!summary ? fbSummary : fbDetails)?.focus();
      return null;
    }
    const pageVal = (fbPage?.value || '').trim();
    const verVal = (fbVersion?.value || '').trim();
    const title = `[${kind}] ${summary}`;
    const lines = [
      `Type: ${kind}`,
      pageVal ? `Canvas page: ${pageVal}` : null,
      verVal ? `StudyRoom version: ${verVal}` : null,
      '',
      details,
    ].filter((x) => x !== null);
    return { title, body: lines.join('\n') };
  }

  if (fbForm) {
    fbForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const rep = buildReport();
      if (!rep) return;
      const mailto = `mailto:manahari.dahal1@gmail.com?subject=${encodeURIComponent(rep.title)}&body=${encodeURIComponent(rep.body)}`;
      window.location.href = mailto;
      if (fbStatus) fbStatus.textContent = 'Opened your email app with the report filled in.';
    });
  }
  if (fbGithub) {
    fbGithub.addEventListener('click', () => {
      const rep = buildReport();
      if (!rep) return;
      const url = `https://github.com/maxdahal/studyroom/issues/new?title=${encodeURIComponent(rep.title)}&body=${encodeURIComponent(rep.body)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      if (fbStatus) fbStatus.textContent = 'Opened a pre-filled GitHub issue in a new tab.';
    });
  }
  if (fbCopy) {
    fbCopy.addEventListener('click', async () => {
      const rep = buildReport();
      if (!rep) return;
      const full = `${rep.title}\n\n${rep.body}`;
      try {
        await navigator.clipboard.writeText(full);
        if (fbStatus) fbStatus.textContent = 'Copied report to your clipboard.';
      } catch {
        if (fbStatus) fbStatus.textContent = 'Could not copy automatically. Try Send by email or Open on GitHub.';
      }
    });
  }
})();
