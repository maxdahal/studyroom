// StudyRoom: Let's study ambient media player + floating mini player + warm light.
//
// Sound is generated with the Web Audio API in the offscreen document
// (offscreen/audio.js) so playback survives Canvas navigation and reloads.
// Zero timer/stopwatch clutter: just soundscapes, volume, a zero-shift
// Warm light section, and a Spotify-style floating mini player.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.focusCapsule) return;
  CF.focusCapsule = true;

  const { h, icon } = CF;

  /* ---------- Audio ---------- */

  const audio = {
    isPlaying: false,
    kind: null,
    lastVol: null,
    send(op, extra = {}) {
      if (!CF.alive()) return;
      try { chrome.runtime.sendMessage({ cf: 'audio', op, ...extra }).catch(() => {}); } catch { /* orphaned */ }
    },
    play(kind, volume) {
      this.isPlaying = true; this.kind = kind; this.lastVol = volume;
      this.send('play', { kind, volume });
    },
    pause() { this.isPlaying = false; this.send('pause'); },
    setVolume(volume) { this.lastVol = volume; this.send('volume', { volume }); },
    destroy() { if (this.isPlaying) this.pause(); },
  };
  if (CF.alive()) {
    chrome.storage.local.get('cfAudio').then(({ cfAudio }) => {
      audio.isPlaying = !!cfAudio?.playing;
      audio.kind = cfAudio?.kind || null;
      paint();
    }).catch(() => {});
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'local' || !CF.alive()) return;
      if (ch.cfAudio) {
        const v = ch.cfAudio.newValue;
        audio.isPlaying = !!v?.playing;
        audio.kind = v?.kind || null;
        paint();
      }
    });
  }

  /* ---------- DOM helpers ---------- */

  const soundOn = () => CF.settings.focusSound !== false;
  const toolsRoot = () => document.getElementById('cf-tools')?.shadowRoot;
  const focusLi = () => toolsRoot()?.querySelector('[data-row="focus"]');
  const rowBtn = () => CF.studyBtnEl?.()
    || document.getElementById('cf-rail')?.shadowRoot?.querySelector('[data-row="tools"] .row');
  const panel = () => { const p = focusLi()?.querySelector('.fpanel'); return p && p.offsetParent !== null ? p : null; };
  const miniBar = () => toolsRoot()?.querySelector('.mp-mini');

  function openFull() {
    focusLi()?.classList.add('is-open');
    focusPlay = true;
    CF.save({ focusPanel: true, focusMini: false });
    paint();
  }
  function minimizePlayer() {
    focusLi()?.classList.remove('is-open');
    CF.save({ focusPanel: false, focusMini: true });
    paint();
  }
  function closePlayer(refocusRail, stopAudio = false) {
    if (stopAudio) audio.pause();
    focusLi()?.classList.remove('is-open');
    CF.save({ focusPanel: false, focusMini: false });
    paint();
    if (refocusRail) requestAnimationFrame(() => rowBtn()?.focus());
  }

  /* ---------- Ambient Sound Media Player ----------
     Spotify / mobile media player layout: atmospheric soundscape cover art,
     track title & queue picker (all 13 sounds + No sound), circular
     Prev · Play/Pause · Next transport, and sleek volume bar with mute. */
  const soundOf = () => CF.SOUNDS.find((x) => x.id === CF.settings.audio) || CF.SOUNDS[0];
  let lastNonZeroVol = 0.4;

  function pickSound(id) {
    const wasPlaying = audio.isPlaying;
    // Set audio.kind before CF.save() so CF.on('apply') never fires a duplicate play().
    audio.kind = id;
    CF.save({ audio: id, focusSound: true });
    if (wasPlaying) audio.play(id, CF.settings.volume);
    paint();
  }
  function stepSound(dir) {
    const list = CF.SOUNDS;
    const i = Math.max(0, list.findIndex((x) => x.id === CF.settings.audio));
    const next = list[(i + dir + list.length) % list.length];
    pickSound(next.id);
  }
  function toggleAudio() {
    if (!soundOn()) {
      audio.kind = CF.settings.audio;
      CF.save({ focusSound: true });
      audio.play(CF.settings.audio, CF.settings.volume);
      paint();
      return;
    }
    if (audio.isPlaying) audio.pause();
    else audio.play(CF.settings.audio, CF.settings.volume);
    paint();
  }

  function soundPicker() {
    const caret = h('button', { type: 'button', class: 'snd__pick', 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
    const wrap = h('div', { class: 'snd snd--hero' });
    let menu = null;
    const onDoc = (e) => { if (!e.composedPath().includes(wrap)) close(); };
    function close(refocus) {
      menu?.remove(); menu = null; caret.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onDoc, true);
      if (refocus) caret.focus();
    }
    function open() {
      const cur = CF.settings.audio;
      let lastGroup = '';
      const on = soundOn();
      const items = [h('button', { type: 'button', role: 'menuitemradio', class: 'snd__item snd__item--none', 'aria-checked': String(!on), tabindex: '-1',
        onclick: () => { close(); audio.pause(); CF.save({ focusSound: false }); paint(); } },
        icon('minus', 15), h('span', { text: 'No sound' }), h('span', { class: 'snd__check' }, icon('check', 14)))];
      for (const sd of CF.SOUNDS) {
        if (sd.group !== lastGroup) { items.push(h('p', { class: 'snd__group', text: sd.group })); lastGroup = sd.group; }
        items.push(h('button', { type: 'button', role: 'menuitemradio', class: 'snd__item', 'aria-checked': String(on && sd.id === cur), tabindex: '-1',
          onclick: () => { close(); pickSound(sd.id); } }, icon(sd.icon, 15), h('span', { text: sd.label }), h('span', { class: 'snd__check' }, icon('check', 14))));
      }
      menu = h('div', { class: 'snd__menu', role: 'menu', 'aria-label': 'Ambient sound' }, items);
      menu.addEventListener('keydown', (e) => {
        const its = [...menu.querySelectorAll('.snd__item')]; const i = its.indexOf(e.target);
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); its[(i + (e.key === 'ArrowDown' ? 1 : -1) + its.length) % its.length].focus(); }
        else if (e.key === 'Tab') close();
      });
      wrap.append(menu);
      caret.setAttribute('aria-expanded', 'true');
      (menu.querySelector('[aria-checked="true"]') || menu.querySelector('.snd__item')).focus();
      setTimeout(() => document.addEventListener('pointerdown', onDoc, true));
    }
    const toggleMenu = (e) => { e.stopPropagation(); menu ? close(true) : open(); };
    caret.addEventListener('click', toggleMenu);
    const play = h('button', { type: 'button', class: 'snd__play', onclick: (e) => { e.stopPropagation(); toggleAudio(); } });
    const coverIcon = h('span', { class: 'mp__cover-icon', 'aria-hidden': 'true' });
    const coverEq = h('span', { class: 'mp__cover-eq', 'aria-hidden': 'true' },
      h('span', { class: 'snd__eq' }, h('i'), h('i'), h('i')), h('span', { text: 'Live' }));
    const cover = h('button', { type: 'button', class: 'mp__cover', 'aria-label': 'Choose a soundscape', title: 'Choose a soundscape', onclick: toggleMenu },
      coverIcon, coverEq);
    const prev = h('button', { type: 'button', class: 'player__skip', 'aria-label': 'Previous sound', title: 'Previous sound',
      onclick: (e) => { e.stopPropagation(); stepSound(-1); } }, icon('prevFill', 19));
    const next = h('button', { type: 'button', class: 'player__skip', 'aria-label': 'Next sound', title: 'Next sound',
      onclick: (e) => { e.stopPropagation(); stepSound(1); } }, icon('nextFill', 19));
    const muteBtn = h('button', { type: 'button', class: 'player__mute', 'aria-label': 'Mute ambient sound', title: 'Mute',
      onclick: (e) => {
        e.stopPropagation();
        const cur = Number(CF.settings.volume ?? 0.4);
        const nextVol = cur > 0 ? 0 : (lastNonZeroVol > 0 ? lastNonZeroVol : 0.4);
        if (cur > 0) lastNonZeroVol = cur;
        if (audio.isPlaying) audio.setVolume(nextVol);
        CF.save({ volume: nextVol });
      } });
    const vol = h('input', { type: 'range', class: 'player__vol', min: '0', max: '100', step: '5', 'aria-label': 'Ambient volume',
      oninput: (e) => {
        const v = Number(e.target.value) / 100;
        if (v > 0) lastNonZeroVol = v;
        e.target.style.setProperty('--fill', `${e.target.value}%`);
        volVal.textContent = `${e.target.value}%`;
        if (audio.isPlaying) audio.setVolume(v);
        CF.save({ volume: v });
      } });
    const volVal = h('span', { class: 'player__vval' });
    const volRow = h('div', { class: 'player__volrow' }, muteBtn, vol, volVal);
    wrap.append(
      cover,
      caret,
      h('div', { class: 'player__transport' }, prev, play, next),
      volRow);
    return { wrap, cover, coverIcon, coverEq, caret, play, prev, next, muteBtn, vol, volVal, volRow };
  }

  function paintToggle(picker) {
    const sd = soundOf();
    const on = soundOn();
    const playing = on && audio.isPlaying;
    const { caret, play, cover, coverIcon, coverEq, muteBtn, vol, volVal, volRow } = picker;
    picker.wrap.classList.toggle('is-playing', playing);
    caret.classList.toggle('is-playing', playing);
    cover.dataset.sound = on ? sd.id : 'off';
    cover.classList.toggle('is-playing', playing);
    coverIcon.replaceChildren(icon(on ? sd.icon : 'volumeOff', 42));
    coverEq.hidden = !playing;
    caret.replaceChildren(
      h('span', { class: 'snd__text' },
        h('span', { class: 'snd__label', text: on ? sd.label : 'No sound' }),
        h('span', { class: 'snd__meta', text: !on ? 'Off' : playing ? `${sd.group} · Playing` : `${sd.group} · Ready` })),
      h('span', { class: 'snd__chev', 'aria-hidden': 'true' }, icon('list', 16)));
    caret.setAttribute('aria-label', `Sound: ${on ? `${sd.label}, ${playing ? 'playing' : 'ready'}` : 'none'}. Choose a sound`);
    caret.title = 'Choose a sound, or No sound';
    play.hidden = false;
    play.className = `snd__play${playing ? ' is-on' : ''}`;
    play.setAttribute('aria-pressed', String(playing));
    play.replaceChildren(icon(playing ? 'pauseFill' : 'playFill', 22));
    play.setAttribute('aria-label', playing ? `Pause ${sd.label}` : `Play ${on ? sd.label : 'sound'}`);
    play.title = playing ? 'Pause ambient sound' : 'Play ambient sound';
    const pct = Math.round((CF.settings.volume ?? 0.4) * 100);
    if (vol.getRootNode().activeElement !== vol && !vol.matches(':active')) vol.value = String(pct);
    vol.style.setProperty('--fill', `${vol.value}%`);
    volVal.textContent = `${vol.value}%`;
    const muted = Number(vol.value) === 0;
    muteBtn.replaceChildren(icon(muted ? 'volumeOff' : 'volume', 15));
    muteBtn.setAttribute('aria-label', muted ? 'Unmute ambient sound' : 'Mute ambient sound');
    muteBtn.title = muted ? 'Unmute' : 'Mute';
    volRow.classList.toggle('is-off', !on);
  }

  /* ---------- Full Player & Floating Mini Player ---------- */

  const pui = {};
  const mui = {};
  let focusPlay = false;

  function fillWarm() {
    if (!pui.warm) return;
    const v = Number(pui.warm.value);
    const lit = !!CF.settings.lamp;
    pui.warm.style.setProperty('--fill', `${(v / 60) * 100}%`);
    pui.warmVal.textContent = lit ? `${v}%` : 'Off';
  }

  function paintPanel() {
    const box = panel();
    if (!box) return;
    if (!box.firstChild) {
      pui.state = h('span', { class: 'fpanel__state' });
      pui.sound = soundPicker();
      pui.light = CF.onoff({ label: 'Warm light', onclick: () => CF.deskLamp?.setLight(!CF.settings.lamp) });
      pui.warm = h('input', { type: 'range', class: 'flight__range', min: '0', max: '60', step: '1', 'aria-label': 'Warmth',
        oninput: () => {
          if (!CF.settings.lamp) return;
          CF.deskLamp?.setWarmth(pui.warm.value);
          fillWarm();
        },
        onchange: () => {
          if (!CF.settings.lamp) return;
          CF.deskLamp?.setWarmth(pui.warm.value, true);
        } });
      pui.warmVal = h('span', { class: 'flight__val' });
      pui.warmRow = h('label', { class: 'flight__warm' },
        h('span', { class: 'flight__wk', text: 'Warmth' }), pui.warm, pui.warmVal);
      box.append(
        h('div', { class: 'fpanel__head' },
          h('button', { type: 'button', class: 'mp__iconbtn mp__min', 'aria-label': 'Minimize to mini player', title: 'Minimize',
            onclick: () => minimizePlayer() }, icon('minus', 17)),
          h('div', { class: 'mp__eyebrow' }, h('span', { class: 'fpanel__title', text: 'Let’s study' }), pui.state),
          h('button', { type: 'button', class: 'fpanel__min mp__iconbtn mp__close', 'aria-label': 'Close player and stop sound', title: 'Close & stop sound',
            onclick: () => closePlayer(true, true) }, icon('close', 16))),
        h('div', { class: 'mp__stage' }, pui.sound.wrap),
        h('div', { class: 'mp__light' },
          h('div', { class: 'flight' },
            h('span', { class: 'flight__label' }, icon('lamp', 15), h('span', { class: 'flight__k', text: 'Warm light' })),
            pui.light),
          pui.warmRow));
    }
    const sndPlaying = soundOn() && audio.isPlaying;
    const lit = !!CF.settings.lamp;
    box.classList.toggle('is-sound', sndPlaying);
    box.classList.toggle('is-lit', lit);
    pui.state.textContent = sndPlaying && lit ? 'Playing · Warm light' : sndPlaying ? 'Playing' : lit ? 'Warm light' : 'Ready';
    paintToggle(pui.sound);
    pui.light.setAttribute('aria-checked', String(lit));
    pui.warm.disabled = !lit;
    pui.warmRow.classList.toggle('is-off', !lit);
    if (document.activeElement !== pui.warm && !pui.warm.matches(':active')) pui.warm.value = String(CF.settings.lampWarmth ?? 30);
    fillWarm();
    if (focusPlay) {
      const b = pui.sound?.play;
      requestAnimationFrame(() => { if (b?.isConnected && b.offsetParent) b.focus(); });
      clearTimeout(focusPlay.t);
      focusPlay = { t: setTimeout(() => { focusPlay = false; }, 600) };
    }
  }

  function paintMini() {
    const bar = miniBar();
    if (!bar) return;
    if (!bar.firstChild) {
      mui.art = h('span', { class: 'mp-mini__art', 'aria-hidden': 'true' });
      mui.title = h('span', { class: 'mp-mini__title' });
      mui.meta = h('span', { class: 'mp-mini__meta' });
      mui.info = h('button', { type: 'button', class: 'mp-mini__info', title: 'Expand player', 'aria-label': 'Expand sound player',
        onclick: () => openFull() },
        mui.art,
        h('span', { class: 'mp-mini__text' }, mui.title, mui.meta));
      mui.prev = h('button', { type: 'button', class: 'mp-mini__btn', 'aria-label': 'Previous sound', title: 'Previous',
        onclick: () => stepSound(-1) }, icon('prevFill', 14));
      mui.play = h('button', { type: 'button', class: 'mp-mini__play', onclick: () => toggleAudio() });
      mui.next = h('button', { type: 'button', class: 'mp-mini__btn', 'aria-label': 'Next sound', title: 'Next',
        onclick: () => stepSound(1) }, icon('nextFill', 14));
      mui.expand = h('button', { type: 'button', class: 'mp-mini__btn', 'aria-label': 'Expand player', title: 'Expand',
        onclick: () => openFull() }, icon('restore', 14));
      mui.close = h('button', { type: 'button', class: 'mp-mini__btn mp-mini__close', 'aria-label': 'Close mini player and stop sound', title: 'Close & stop sound',
        onclick: () => closePlayer(false, true) }, icon('close', 14));
      bar.append(
        mui.info,
        h('div', { class: 'mp-mini__ctrl' }, mui.prev, mui.play, mui.next),
        h('div', { class: 'mp-mini__win' }, mui.expand, mui.close));
    }
    const sd = soundOf();
    const on = soundOn();
    const playing = on && audio.isPlaying;
    bar.classList.toggle('is-playing', playing);
    mui.art.dataset.sound = on ? sd.id : 'off';
    mui.art.replaceChildren(playing ? h('span', { class: 'snd__eq' }, h('i'), h('i'), h('i')) : icon(on ? sd.icon : 'volumeOff', 17));
    mui.title.textContent = on ? sd.label : 'No sound';
    mui.meta.textContent = !on ? 'Off' : playing ? 'Playing' : 'Ready';
    mui.play.setAttribute('aria-pressed', String(playing));
    mui.play.setAttribute('aria-label', playing ? `Pause ${sd.label}` : `Play ${on ? sd.label : 'sound'}`);
    mui.play.title = playing ? 'Pause' : 'Play';
    mui.play.replaceChildren(icon(playing ? 'pauseFill' : 'playFill', 14));
  }

  function paint() {
    paintPanel();
    paintMini();
    CF.deskLamp?.paint();
    const row = rowBtn();
    if (!row) return;
    const status = row.querySelector('.row__status');
    const sound = CF.active && soundOn() && audio.isPlaying;
    const sd = soundOf();
    const lit = CF.active && !!CF.settings.lamp;
    row.setAttribute('aria-expanded', String(!!CF.settings.focusPanel));
    row.classList.toggle('is-sound', sound);
    row.classList.toggle('is-lit', lit);
    row.classList.toggle('is-on', sound || lit);
    const label = row.querySelector('.row__label');
    if (label) label.textContent = 'Let’s study';
    if (status) status.textContent = sound ? sd.label : '';
    const ind = (k, on, tip) => { const el = row.querySelector(`.tind--${k}`); if (el) { el.classList.toggle('is-on', !!on); el.title = tip; } };
    ind('sound', sound, sound ? `${sd.label} playing` : 'No sound playing');
    ind('light', lit, lit ? `Warm light ${CF.settings.lampWarmth ?? 30}%` : 'Warm light off');
    const parts = [sound ? `${sd.label} playing` : '', lit ? 'warm light on' : ''].filter(Boolean);
    row.setAttribute('aria-label', parts.length ? `Let’s study. ${parts.join('. ')}` : 'Let’s study');
  }

  CF.paintFocusRow = () => paint();
  CF.focusState = () => ({ busy: false, playing: soundOn() && audio.isPlaying, sound: soundOf().label });
  CF.focusPaint = paint;

  CF.focusSession = () => {
    if (CF.settings.focusPanel) { closePlayer(false); return; }
    openFull();
  };

  CF.on('apply', (st) => {
    if (audio.isPlaying && document.visibilityState === 'visible') {
      if (audio.kind !== st.audio) audio.play(st.audio, st.volume);
      else if (audio.lastVol !== st.volume) audio.setVolume(st.volume);
    }
    paint();
  });
  CF.on('route', () => paint());
  CF.on('teardown', () => { audio.destroy(); });
})();
