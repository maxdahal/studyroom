// StudyRoom: warm light (part of Let's study).
//
// Warm light: a full-window amber layer (mix-blend-mode: multiply, 0–60%)
// that ignores the pointer, so every click, scroll and selection goes
// straight to Canvas. Browsers can't change the screen's own colour
// temperature (Night Shift / Night Light); this is the in-page version.
//
// Controls live in the Let's study media player (focus-capsule.js).
// Settings: lamp, lampWarmth (core.js). Shortcut: Alt+L.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.deskLamp) return;
  const { h } = CF;

  const MAX = 60;
  const clamp = (n) => Math.max(0, Math.min(MAX, Math.round(Number(n) || 0)));

  /* ---------- Warm light ---------- */
  function paintLight() {
    const s = CF.settings;
    let el = document.getElementById('cf-lamp-light');
    if (!CF.active || !s.lamp) { el?.remove(); return; }
    if (!el) {
      el = h('div', { id: 'cf-lamp-light', 'data-cf': '', 'aria-hidden': 'true' });
      document.documentElement.append(el);
    }
    const a = clamp(s.lampWarmth) / 100;
    el.style.cssText = `position:fixed;inset:0;z-index:2147483646;pointer-events:none;mix-blend-mode:multiply;background:rgba(255,180,90,${a});transition:background-color 300ms ease`;
  }
  function setLight(on) {
    CF.save({ lamp: !!on });
  }
  function setWarmth(v, keep) {
    CF.settings.lampWarmth = clamp(v);
    paintLight();
    if (keep) CF.save({ lampWarmth: clamp(v) });
  }

  function apply() {
    paintLight();
    document.getElementById('cf-lamp')?.remove();
    CF.setBodyClass('cf-focus-banner', false);
    CF.setBodyClass('cf-lamp-on', CF.active && !!CF.settings.lamp);
  }

  CF.deskLamp = { setLight, setWarmth, paint: () => {}, MAX };
  CF.on('apply', apply);
  CF.on('route', apply);
  CF.on('teardown', () => {
    for (const id of ['cf-lamp-light', 'cf-lamp']) document.getElementById(id)?.remove();
    CF.setBodyClass('cf-focus-banner', false);
    CF.setBodyClass('cf-lamp-on', false);
  });
  // Alt+L: warm light on/off.
  addEventListener('keydown', (e) => {
    if (!CF.active || !e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyL') return;
    if (e.target.closest?.('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault(); setLight(!CF.settings.lamp);
  });
})();
