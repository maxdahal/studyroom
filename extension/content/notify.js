// StudyRoom: a short confirmation after every finished action (a snackbar).
//
//   CF.notify('Settings saved')
//   CF.notify(`Pinned ${name}`, { undo: () => ... })
//
// One at a time, bottom right, read out politely by screen readers. It
// pauses while hovered or focused and never covers the page for long. It
// shows in the browser's top layer so it also appears above the settings
// drawer.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.notify) return;
  const { h, icon } = CF;
  let timer = 0;
  let left = 0;
  let started = 0;
  let seq = 0;               // bumps on every show, so a pending hide can't close a newer message

  function parts() {
    const { root, fresh } = CF.mountHost('cf-notify', 'styles/notify.css', (el) => document.body.append(el));
    let bar = root.querySelector('.snack');
    if (fresh || !bar) {
      const live = h('p', { class: 'snack__text', role: 'status', 'aria-live': 'polite' });
      bar = h('div', { class: 'snack', popover: 'manual' },
        h('span', { class: 'snack__icon', 'aria-hidden': 'true' }, icon('check', 14)),
        live,
        h('div', { class: 'snack__actions' }));
      const pause = () => { if (!timer) return; clearTimeout(timer); timer = 0; left -= Date.now() - started; };
      const resume = () => { if (!timer && bar.matches(':popover-open')) run(Math.max(left, 1500)); };
      bar.addEventListener('pointerenter', pause);
      bar.addEventListener('pointerleave', resume);
      bar.addEventListener('focusin', pause);
      bar.addEventListener('focusout', resume);
      root.append(bar);
    }
    return bar;
  }

  function run(ms) { left = ms; started = Date.now(); timer = setTimeout(hide, ms); }

  function hide() {
    clearTimeout(timer); timer = 0;
    const bar = document.getElementById('cf-notify')?.shadowRoot?.querySelector('.snack');
    if (!bar?.matches(':popover-open')) return;
    const mine = seq;
    bar.classList.add('is-leaving');
    setTimeout(() => { if (mine !== seq) return; bar.classList.remove('is-leaving'); try { bar.hidePopover(); } catch { /* gone */ } }, 160);
  }

  CF.notify = (text, opts = {}) => {
    if (!CF.active || !document.body || !text) return;
    // Changes made inside the drawer wait for Save; say so instead of overpromising.
    if (opts.draft && CF.dirty) text = `${text} Save changes to keep it.`;
    const bar = parts();
    seq++;
    bar.classList.remove('is-leaving');
    bar.dataset.tone = opts.tone || 'ok';
    bar.querySelector('.snack__icon').replaceChildren(icon(opts.tone === 'info' ? 'clock' : 'check', 14));
    // Clear, then set, so the same message twice is still announced.
    const live = bar.querySelector('.snack__text');
    live.textContent = '';
    requestAnimationFrame(() => { live.textContent = text; });
    const acts = [];
    if (opts.undo) {
      acts.push(h('button', { type: 'button', class: 'snack__btn', onclick: () => { hide(); opts.undo(); CF.notify('Undone.', { tone: 'info' }); } }, 'Undo'));
    }
    acts.push(h('button', { type: 'button', class: 'snack__x', 'aria-label': 'Dismiss', title: 'Dismiss', onclick: hide }, icon('close', 14)));
    bar.querySelector('.snack__actions').replaceChildren(...acts);
    // Re-open so it sits above anything opened since (like the drawer).
    try { if (bar.matches(':popover-open')) bar.hidePopover(); bar.showPopover(); } catch { /* no popover support */ }
    clearTimeout(timer);
    run(opts.undo ? 7000 : 4000);
  };

  CF.on('teardown', () => { clearTimeout(timer); timer = 0; document.getElementById('cf-notify')?.remove(); });
})();
// When to use CF.notify: only for actions that matter and aren't already
// visible on screen — saves, deletions (with Undo), errors, and things that
// happen on their own (a timer finishing). Folding, toggles, switches and
// playing a sound show their result in place, so they get no message.
