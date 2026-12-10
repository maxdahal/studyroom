// StudyRoom: Canvas's new (widget) dashboard.
//
// Canvas's new dashboard view has its own widgets and a "Customize dashboard"
// mode (add, move, remove widgets; Cancel or Save changes). We don't rebuild
// any of it. We notice which view is showing, theme the widgets as Flow cards
// (dashboard.css), and put a shortcut to Canvas's own Customize in our top bar.
// Canvas's own buttons stay exactly where they are.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.widgetDash) return;

  const q = (id) => document.querySelector(`[data-testid="${id}"]`);
  const FLAG = 'cfOpenCustomize';   // set before switching views, read after
  let state = '';
  let t = 0;

  const api = CF.widgetDash = {
    // 'widgets' | 'editing' | 'classic' | 'none'
    view() {
      if (CF.page !== 'dashboard') return 'none';
      if (q('widget-columns') || q('dashboard-tabs')) return q('customize-dashboard-button') ? 'widgets' : 'editing';
      return q('switch-to-new-dashboard-button') ? 'classic' : 'none';
    },
    // Open Canvas's own Customize dashboard mode.
    customize() {
      const btn = q('customize-dashboard-button');
      if (!btn) return false;
      btn.click();
      requestAnimationFrame(() => { q('dashboard-heading')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
      return true;
    },
    // Back to the classic view (Flow's dashboard), with Canvas's own button.
    back() {
      const btn = q('switch-to-old-dashboard-button');
      if (!btn) { CF.notify?.('Couldn’t find Canvas’s “Switch to old dashboard view” button on this page.', { tone: 'error' }); return false; }
      btn.click();
      return true;
    },
    // From the classic view: switch with Canvas's own button, then open Customize.
    switchAndCustomize() {
      const btn = q('switch-to-new-dashboard-button');
      if (!btn) return false;
      try { sessionStorage.setItem(FLAG, String(Date.now())); } catch {}
      btn.click();
      return true;
    },
  };

  function check() {
    t = 0;
    const v = api.view();
    // setBodyClass: core keeps classes registered this way when it re-applies settings.
    CF.setBodyClass('cf-widget-dash', v === 'widgets' || v === 'editing');
    CF.setBodyClass('cf-widget-editing', v === 'editing');
    if (v === 'widgets') {
      let at = 0; try { at = Number(sessionStorage.getItem(FLAG)) || 0; } catch {}
      if (at && Date.now() - at < 60e3) { try { sessionStorage.removeItem(FLAG); } catch {} api.customize(); }
    }
    remember(v);
    // Arrived from another page's "Back to Flow's dashboard": press Canvas's switch.
    if (v === 'widgets') {
      let go = 0; try { go = Number(sessionStorage.getItem(GO)) || 0; } catch {}
      if (go && Date.now() - go < 60e3) { try { sessionStorage.removeItem(GO); } catch {} api.back(); }
    }
    banner(v);
    if (v !== state) { state = v; if (CF.active) CF.renderTopBar?.(); }
  }

  // Canvas's new dashboard is a per-account choice, so it follows people to
  // every page. We remember which view the dashboard showed last (cfNewDash)
  // and show a banner on every page while it's the new one, with one click
  // back to Flow's dashboard. Off the dashboard that click opens the
  // dashboard and presses Canvas's own "Switch to old dashboard view" there.
  // "Not now" hides it for this tab. It sits above the page and covers nothing.
  const HIDE = 'cfNewDashBannerHidden';
  const GO = 'cfGoClassic';
  let onNew = false;
  if (CF.alive()) chrome.storage.local.get('cfNewDash').then(({ cfNewDash }) => { onNew = !!cfNewDash; later(); }).catch(() => {});
  function remember(v) {
    const now = v === 'widgets' || v === 'editing' ? true : v === 'classic' ? false : null;
    if (now === null || now === onNew) return;
    onNew = now;
    if (CF.alive()) chrome.storage.local.set({ cfNewDash: now }).catch(() => {});
  }
  function goBack() {
    if (CF.page === 'dashboard') { api.back(); return; }
    try { sessionStorage.setItem(GO, String(Date.now())); } catch {}
    location.assign('/');
  }
  function banner(v) {
    const host = document.getElementById('cf-newdash');
    let hidden = false; try { hidden = sessionStorage.getItem(HIDE) === '1'; } catch {}
    const onDash = CF.page === 'dashboard';
    // Dashboard: only on the new view itself (not while Customize is open).
    // Other pages: whenever the dashboard is set to the new view.
    const want = CF.active && !hidden && (onDash ? v === 'widgets' : onNew);
    if (!want) { host?.remove(); return; }
    const content = document.getElementById('content') || document.getElementById('main');
    if (!content) return;
    if (host && host.isConnected) { if (content.firstElementChild !== host && host.parentElement === content) content.prepend(host); return; }
    const { root } = CF.mountHost('cf-newdash', ['styles/widgets.css', 'styles/alerts.css'], (el) => content.prepend(el));
    const { h, icon } = CF;
    root.querySelector('.alert')?.remove();
    root.append(h('section', { class: 'alert alert--info', role: 'region', 'aria-label': 'Canvas’s new dashboard' },
      h('span', { class: 'alert__icon', 'aria-hidden': 'true' }, icon('info', 16)),
      h('div', { class: 'alert__body' },
        h('p', { class: 'alert__title', text: onDash ? 'You’re on Canvas’s new dashboard' : 'Your dashboard is set to Canvas’s new design' }),
        h('p', { class: 'alert__meta', text: 'StudyRoom’s dashboard, with Up next, Calendar, course covers and the toolbar, is on the classic view.' })),
      h('div', { class: 'alert__actions' },
        h('button', { type: 'button', class: 'abtn abtn--primary', onclick: goBack }, icon('home', 14), h('span', { text: 'Back to StudyRoom' })),
        h('button', { type: 'button', class: 'abtn abtn--ghost', onclick: () => { try { sessionStorage.setItem(HIDE, '1'); } catch {} document.getElementById('cf-newdash')?.remove(); } }, 'Not now'))));
  }
  const later = () => { if (!t) t = setTimeout(check, 150); };

  const mo = new MutationObserver((recs) => { if (recs.some((r) => !r.target.closest?.('[data-cf]'))) later(); });
  const start = () => { mo.observe(document.body, { childList: true, subtree: true }); later(); };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start, { once: true });
  CF.on('apply', later);
  CF.on('route', later);
  CF.on('teardown', () => { document.getElementById('cf-newdash')?.remove(); CF.setBodyClass('cf-widget-dash', false); CF.setBodyClass('cf-widget-editing', false); state = ''; });
})();
