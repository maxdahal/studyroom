// StudyRoom: preferences drawer. Slides out from the left edge over the
// rail whose workspace card opens it. Lives in a shadow root inside
// <div id="cf-settings" data-cf>. A modal <dialog> gives focus trapping,
// Escape to close and an inert page for free.
//
//   [⚡] StudyRoom Preferences                       [ON | OFF]  [✕]
//        Personalize your academic workspace
//   ┌──────────────────┬──────────────────────────────────────────┐
//   │ Appearance       │  one section at a time                    │
//   │ Classes          │                                           │
//   │ Themes           │                                           │
//   │ Schedule         │                                           │
//   │ Focus            │                                           │
//   │ ⓘ About          │  → small dialog (version, note, feedback) │
//   └──────────────────┴──────────────────────────────────────────┘

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.settingsDrawer) return;
  CF.settingsDrawer = true;

  const { h, icon } = CF;
  const ui = {};

  const THEMES = [
    { id: 'light', label: 'Light', icon: 'sun' },
    { id: 'paper', label: 'Warm Paper', icon: 'book' },
    { id: 'sage', label: 'Sage', icon: 'leaf' },
    { id: 'campus', label: 'Campus Blue', icon: 'book' },
    { id: 'blossom', label: 'Blossom', icon: 'heart' },
    { id: 'dark', label: 'Dark', icon: 'moon' },
    { id: 'cozy', label: 'Cozy Dark', icon: 'coffee' },
    { id: 'oled', label: 'OLED Black', icon: 'square' },
  ];
  const FONT_SIZES = [
    { id: 'small', label: 'Small' },
    { id: 'default', label: 'Default' },
    { id: 'large', label: 'Large' },
    { id: 'xlarge', label: 'Larger' },
  ];
  const LINE_SPACINGS = [
    { id: 'compact', label: 'Tight' },
    { id: 'default', label: 'Default' },
    { id: 'relaxed', label: 'Relaxed' },
  ];
  const FONTS = [
    { id: 'geist', label: 'Geist Sans' },
    { id: 'canvas', label: 'Canvas default' },
    { id: 'roboto', label: 'Roboto Flex' },
    { id: 'sf', label: 'SF Pro' },
    { id: 'serif', label: 'Editorial Serif' },
    { id: 'dyslexic', label: 'OpenDyslexic' },
  ];
  const ACCENTS = [
    { id: 'blue', label: 'Blue' },
    { id: 'terracotta', label: 'Terracotta' },
    { id: 'mono', label: 'Monochrome' },
    { id: 'slate', label: 'Slate' },
    { id: 'emerald', label: 'Emerald' },
    { id: 'amber', label: 'Amber' },
    { id: 'custom', label: 'Pick any color' },
  ];
  const ACCENT_STYLES = [
    { id: 'modern', label: 'Modern' },
    { id: 'solid', label: 'Solid' },
  ];
  const COVERS = [
    { id: 'curated', label: 'Curated covers', desc: 'Calm built-in art' },
    { id: 'solid', label: 'Minimal solids', desc: 'Course color only' },
    { id: 'native', label: 'Native Canvas', desc: 'Images as Canvas has them' },
  ];
  const CARD_LAYOUTS = [
    { id: 'gallery', label: 'Gallery' },
    { id: 'staggered', label: 'Staggered' },
    { id: 'split', label: 'Split' },
  ];
  const TODAY_STYLES = [
    { id: 'dropdown', label: 'Dropdown' },
    { id: 'dialog', label: 'Dialog' },
  ];
  const DENSITY = [
    { id: 'compact', label: 'Compact' },
    { id: 'spacious', label: 'Spacious' },
  ];
  const VIEWS = [
    { id: 'grid', label: 'Grid', icon: 'grid' },
    { id: 'list', label: 'List', icon: 'list' },
  ];
  const SYNC = [
    { id: '15', label: '15 min' },
    { id: '30', label: '30 min' },
    { id: '60', label: '1 hour' },
  ];
  const SOUNDS = CF.SOUNDS;

  /* ---------- Controls ---------- */

  // Segmented / card radio group: native radios, so arrow keys work.
  function radios(key, label, options, variant, render, toValue = (id) => id) {
    const group = h('div', { class: `seg seg--${variant}`, role: 'radiogroup', 'aria-label': label });
    for (const opt of options) {
      group.append(h('label', { class: 'seg__opt' },
        h('input', { type: 'radio', name: `cf-${key}`, value: opt.id, class: 'seg__input',
          onchange: () => CF.save(key === 'font' && opt.id !== 'dyslexic'
            ? { font: opt.id, lastFont: opt.id }
            : { [key]: toValue(opt.id) }) }),
        h('span', { class: 'seg__face' }, render ? render(opt) : opt.label)));
    }
    return group;
  }

  function toggle(label, desc, get, set, bag) {
    const id = `cf-t-${Math.random().toString(36).slice(2, 8)}`;
    const btn = CF.onoff({ labelledby: id, onclick: () => set(!get()) });
    (bag || (ui.toggles ||= [])).push({ btn, get });
    return h('div', { class: 'row' },
      h('div', { class: 'row__text' },
        h('span', { class: 'row__label', id, text: label }),
        desc ? h('span', { class: 'row__desc', text: desc }) : null),
      btn);
  }

  // A setting: name and explanation on the left, the control on the right.
  // Every setting is one row: name and hint on the left, the control on the
  // right. Big pickers (theme cards, backgrounds, packs, tiles) pass
  // wide = true and sit full width under their name instead.
  const field = (label, control, hint, wide = false) => h('div', { class: `field${wide ? ' field--wide' : ''}` },
    h('div', { class: 'field__head' },
      h('span', { class: 'field__label', text: label }),
      hint ? h('p', { class: 'field__hint', text: hint }) : null),
    h('div', { class: 'field__control' }, control));

  // A section: a short header (name + one line on what's inside), then
  // chapters. Each chapter has its own title and one card of settings.
  const LEADS = {
    theme: 'Theme, accent, font and how course covers look.',
    covers: 'Cover packs, your own photos and a cover for each course.',
    dashboard: 'Layout, grade privacy and school label.',
    classes: 'Class times, pins and course nicknames.',
    schedule: 'Your own due dates and deadline reminders.',
    focus: 'Reading comfort and single-course focus.',
  };
  const section = (id, title, icn, ...kids) => h('section', { class: 'sect', id: `cf-sect-${id}`, 'aria-labelledby': `cf-sect-${id}-t` },
    h('header', { class: 'sect__hero' },
      h('div', { class: 'sect__heading' },
        h('h3', { class: 'sect__title', id: `cf-sect-${id}-t`, text: title }),
        LEADS[id] ? h('p', { class: 'sect__lead', text: LEADS[id] }) : null)),
    kids);
  let gid = 0;
  // A group: a title (and one line on it) above one card of rows.
  const group = (title, hint, ...kids) => {
    const id = `cf-g-${++gid}`;
    return h('section', { class: 'group', 'aria-labelledby': id },
      h('div', { class: 'group__head' },
        h('h4', { class: 'group__title', id, text: title }),
        hint ? h('p', { class: 'group__hint', text: hint }) : null),
      h('div', { class: 'group__body' }, kids));
  };

  /* ---------- Sections (Simple Main Settings) ---------- */

  function themeSection() {
    return section('theme', 'Theme', 'palette',
      group('Theme', 'Changes apply right away and are saved as you go.',
        field('Theme', radios('theme', 'Theme', THEMES, 'cards', (th) => [
          h('span', { class: `swatch swatch--${th.id}` }, icon(th.icon, 14)),
          h('span', { class: 'seg__text', text: th.label })]), 'Campus Blue is a light sky blue and Blossom a soft pink. Neither is any school’s or brand’s official colors.', true),
        field('Accent', radios('accent', 'Accent color', ACCENTS, 'dots', (a) => a.id === 'custom'
          ? [h('span', { class: 'dot dot--wheel', title: 'Pick any color' }, ui.accentPick = h('input', { type: 'color', class: 'wheel-input', 'aria-label': 'Pick any accent color',
            oninput: (e) => CF.save({ accent: 'custom', accentCustom: e.target.value }) })), h('span', { class: 'sr', text: a.label })]
          : [h('span', { class: `dot dot--${a.id}`, 'aria-hidden': 'true' }), h('span', { class: 'sr', text: a.label })]),
          'Highlights and focus rings. The rainbow dot picks any color.'),
        field('Accent style', radios('accentStyle', 'Accent style', ACCENT_STYLES, 'pill'),
          'Modern uses soft tinted active buttons; Solid fills them with the accent.'),
        field('Font', radios('font', 'Font', FONTS, 'chips', (f) =>
          h('span', { class: `font-sample font-sample--${f.id}`, text: f.label })), 'For body text. Headings use Newsreader, except with OpenDyslexic or Canvas’s font.', true)),
      ui.t.styleGroup,
      group('Your themes', 'Save the current look, share it as a code or file, or bring in someone else’s.',
        h('div', { class: 'row' },
          h('div', { class: 'row__text' },
            h('span', { class: 'row__label', text: 'Save, share or import' }),
            h('span', { class: 'row__desc', text: 'Your theme, accent and covers travel together.' })),
          h('button', { type: 'button', class: 'btn', 'aria-haspopup': 'dialog', onclick: () => ui.t.openShare() },
            icon('share', 18), h('span', { text: 'Share or import' })))));
  }

  function coversSection() {
    return section('covers', 'Covers', 'image', ui.t.coversGroup, ui.t.coursesGroup);
  }

  function dashboardSection() {
    return section('dashboard', 'Dashboard', 'grid',
      group('Layout', 'How your courses show on the Dashboard.',
        field('Card layout', radios('cardLayout', 'Card layout', CARD_LAYOUTS, 'pill'), 'Frameless gallery, staggered editorial, or floating split cards.'),
        field('Card size', radios('density', 'Card size', DENSITY, 'pill'), 'Also under Display on the Dashboard.'),
        field('Your day opens as', radios('todayStyle', 'Your day opens as', TODAY_STYLES, 'pill'), 'A dropdown over your cards, or a dialog in the middle of the screen.'),
        toggle('Blur grades', 'Scores stay hidden until you hover or focus them.', () => CF.settings.blurGrades, (v) => CF.save({ blurGrades: v })),
        field('School name', school(), 'Shown in the top navigation bar.')));
  }

  function school() {
    const input = h('input', { class: 'text', type: 'text', maxlength: '40', 'aria-label': 'School name' });
    input.addEventListener('change', () => CF.save({ school: input.value.trim() }));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
    ui.school = input;
    return input;
  }

  /* Schedule & syllabi: add a date, paste syllabus dates, export / subscribe. */
  function schedule() {
    const courses = () => (CF.data?.favIds || []).map((id) => CF.courseById?.(id)).filter(Boolean);
    const courseSelect = (label) => {
      const sel = h('select', { class: 'text select', 'aria-label': label },
        h('option', { value: '', text: 'No course' }),
        courses().map((c) => h('option', { value: c.id, text: CF.shortCode(c.code || c.name) })));
      return sel;
    };
    const note = (el, text, tone) => { el.textContent = text; el.dataset.tone = tone || ''; if (tone === 'ok') CF.notify?.(text); };

    // Add one date (compact 2-row inline bar)
    const title = h('input', { class: 'text', type: 'text', maxlength: '120', placeholder: 'What’s due? (e.g. Reading response 7)', 'aria-label': 'What is due' });
    const date = h('input', { class: 'text', type: 'date', 'aria-label': 'Due date' });
    const time = h('input', { class: 'text text--time', type: 'time', value: '23:59', 'aria-label': 'Due time' });
    const course1 = courseSelect('Course for this date');
    const addMsg = h('p', { class: 'msg', role: 'status' });
    const addForm = h('form', { class: 'form', onsubmit: (e) => {
      e.preventDefault();
      if (!title.value.trim() || !date.value) { note(addMsg, 'Add a title and a date.', 'error'); return; }
      CF.schedule?.add([{ title: title.value.trim(), due: new Date(`${date.value}T${time.value || '23:59'}`), courseId: course1.value }]);
      note(addMsg, `Added “${title.value.trim()}”.`, 'ok');
      title.value = '';
      renderMine();
    } },
    h('div', { class: 'form__top' }, title, course1),
    h('div', { class: 'form__bottom' }, date, time,
      h('button', { type: 'submit', class: 'btn btn--primary' }, icon('plus', 18), h('span', { text: 'Add' }))),
    addMsg);

    // Paste syllabus dates
    const paste = h('textarea', { class: 'text area', rows: '4', 'aria-label': 'Syllabus text',
      placeholder: 'Oct 3 – Essay 1 draft\n10/17 Midterm, 9:30am\nNov 21: Final proposal due 11:59 pm' });
    const course2 = courseSelect('Course for pasted dates');
    const preview = h('ul', { class: 'found', hidden: true });
    const pasteMsg = h('p', { class: 'msg', role: 'status' });
    let found = [];
    const fmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const addAll = h('button', { type: 'button', class: 'btn btn--primary', hidden: true, onclick: () => {
      const picked = found.filter((f, i) => preview.querySelector(`#cf-f-${i}`)?.checked);
      const n = CF.schedule?.add(picked.map((f) => ({ ...f, courseId: course2.value }))) || 0;
      note(pasteMsg, n ? `Added ${n} date${n === 1 ? '' : 's'} to your schedule.` : 'Nothing selected.', n ? 'ok' : 'error');
      found = []; preview.hidden = true; addAll.hidden = true; paste.value = '';
      renderMine();
    } });
    const findBtn = h('button', { type: 'button', class: 'btn', onclick: () => {
      found = CF.schedule?.parse(paste.value) || [];
      preview.replaceChildren(...found.map((f, i) => h('li', {},
        h('label', { class: 'found__row' },
          h('input', { type: 'checkbox', id: `cf-f-${i}`, checked: true }),
          h('span', { class: 'found__title', text: f.title }),
          h('span', { class: 'found__when', text: fmt.format(f.due) })))));
      preview.hidden = !found.length;
      addAll.hidden = !found.length;
      addAll.replaceChildren(icon('plus', 18), h('span', { text: `Add ${found.length} date${found.length === 1 ? '' : 's'}` }));
      note(pasteMsg, found.length ? '' : 'No dates found. Put one item per line, with a date like “Oct 3” or “10/3”.', found.length ? '' : 'error');
    } }, icon('search', 18), h('span', { text: 'Find dates' }));

    // Your dates
    const mine = h('ul', { class: 'mine' });
    const mineFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    function renderMine() {
      const list = (CF.schedule?.events || []).slice().sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
      mine.replaceChildren(...(list.length ? list.map((e) => h('li', { class: 'mine__row' },
        h('span', { class: 'mine__title', text: e.title }),
        h('span', { class: 'mine__when', text: mineFmt.format(new Date(e.due)) }),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${e.title}`, title: 'Remove',
          onclick: () => { CF.schedule?.remove(e.id); renderMine(); CF.notify?.(`Removed “${e.title}”.`); } }, icon('trash', 18))))
        : [h('li', { class: 'mine__empty', text: 'No personal dates yet.' })]));
    }
    ui.renderMine = renderMine;

    // Reminder banner row: toggle + inline "Show me" preview button on one clean row.
    const bannerId = `cf-t-${Math.random().toString(36).slice(2, 8)}`;
    const bannerBtn = CF.onoff({ labelledby: bannerId, onclick: () => CF.save({ deadlineBanner: !(CF.settings.deadlineBanner !== false) }) });
    (ui.toggles ||= []).push({ btn: bannerBtn, get: () => CF.settings.deadlineBanner !== false });
    const bannerRow = h('div', { class: 'row' },
      h('div', { class: 'row__text' },
        h('span', { class: 'row__label', id: bannerId, text: 'Reminder banner' }),
        h('span', { class: 'row__desc', text: 'Top banner for work overdue or due within 3 days.' })),
      h('div', { class: 'row__ctrl' },
        h('button', { type: 'button', class: 'btn btn--ghost', title: 'Preview what a reminder banner looks like',
          onclick: () => { CF.toggleSettings?.(); CF.previewAlert?.(); } }, icon('eye', 18), h('span', { text: 'Show me' })),
        bannerBtn));

    renderMine();
    return section('schedule', 'Schedule', 'calendar',
      group('Personal dates', 'Dates you add show up in Up next alongside Canvas deadlines. Saved on your computer.',
        addForm,
        mine,
        h('details', { class: 'tool disclose' },
          h('summary', { class: 'disclose__sum' }, h('span', { class: 'tool__title', text: 'Paste dates from a syllabus' }), icon('down', 15)),
          h('div', { class: 'disclose__body' },
            h('p', { class: 'field__hint', text: 'Paste one item per line with a date like “Oct 3” or “10/3”, then pick which ones to add.' }),
            paste, h('div', { class: 'form__bottom' }, course2, findBtn, addAll), preview, pasteMsg))),
      group('Reminders', 'How StudyRoom alerts you about upcoming work.',
        bannerRow,
        toggle('Desktop alerts', 'Notify 24 hours and 2 hours before a due date.', () => CF.settings.notifications, (v) => CF.save({ notifications: v })),
        field('Check Canvas every', radios('syncEvery', 'How often to check', SYNC, 'pill', null, Number), 'How often to refresh deadlines.')));
  }

  function crunch() {
    const sel = h('select', { class: 'text select', 'aria-label': 'Crunch mode: show one course',
      onchange: (e) => CF.save({ focusCourse: e.target.value }) },
      h('option', { value: '', text: 'Off (show all courses)' }),
      (CF.data?.favIds || []).map((id) => CF.courseById?.(id)).filter(Boolean)
        .map((c) => h('option', { value: c.id, text: CF.displayName?.(c.id, null) || CF.shortCode(c.code || c.name) })));
    ui.crunch = sel;
    return sel;
  }

  function focus() {
    return section('focus', 'Focus', 'focus',
      group('Reading', 'Make course pages easier on the eyes.',
        field('Text size', radios('fontSize', 'Reading text size', FONT_SIZES, 'pill'), 'Scales course pages, assignments and discussions.'),
        field('Line spacing', radios('lineSpacing', 'Reading line spacing', LINE_SPACINGS, 'pill'), 'Adjusts space between lines and paragraphs.'),
        toggle('OpenDyslexic font', null, () => CF.settings.font === 'dyslexic',
          (v) => CF.save({ font: v ? 'dyslexic' : (CF.settings.lastFont || 'geist') })),
        toggle('Bionic reading', 'Bolds the start of words in course readings.', () => CF.settings.bionic, (v) => CF.save({ bionic: v })),
        toggle('Reduce motion', 'Turns off animations and slide-ins.', () => CF.settings.reduceMotion, (v) => CF.save({ reduceMotion: v }))),
      group('Dashboard focus', 'Cut down distractions while you work on one class.',
        field('Crunch mode', crunch(), 'Show just one course on the dashboard while you focus.')));
  }

  /* Themes & covers: theme packs, per-course covers / nicknames / pins,
     and sharing a theme as a code or a file. */
  // Covers a share code may carry: built-in art and bundled photo packs only.
  // No https:// links: a shared code must not make StudyRoom load images from
  // someone else's server (that would leak the importer's IP and school).
  const COVER_RE = /^(preset:[a-z]+|photo:\d{1,5}|upload:[a-z0-9_-]+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/;
  const THEME_PREFIX = 'CFTHEME1:';

  const packs = () => CF.covers?.packs() || [];

  const thumbStyle = (cover, id) => {
    const C = CF.covers;
    if (cover?.startsWith('photo:')) return { backgroundImage: `url("${C.photoUrl(cover.slice(6), 240, 135)}")` };
    return { background: C ? C.preview(cover, id) : '' };
  };
  // Photo thumbnails load from Lorem Picsum without a referrer; local uploads read directly from cfUploads.
  const thumb = (cover, id, cls = 'thumb') => {
    const el = h('span', { class: cls, 'aria-hidden': 'true' });
    if (cover?.startsWith('photo:')) {
      el.append(h('img', { src: CF.covers.photoUrl(cover.slice(6), 240, 135), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', decoding: 'async' }));
    } else if (cover?.startsWith('https:')) {
      // An image link the user pasted: load it without the Canvas page as referrer.
      el.append(h('img', { src: cover, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', decoding: 'async' }));
    } else if (cover?.startsWith('upload:')) {
      const src = CF.covers?.uploadUrl?.(cover.slice(7));
      if (src) el.append(h('img', { src, alt: '', decoding: 'async' }));
      else Object.assign(el.style, thumbStyle('', id));
    } else Object.assign(el.style, thumbStyle(cover, id));
    return el;
  };

  function applyCovers(covers, ids = CF.covers.list().map((c) => c.id)) {
    if (!covers.length || !ids.length) return;
    const patch = {};
    ids.forEach((id, i) => { patch[id] = { cover: covers[i % covers.length] }; });
    CF.saveCourses(patch);
    CF.notify?.(`New covers on ${ids.length} course${ids.length === 1 ? '' : 's'}.`, { draft: true });
    if (CF.settings.coverStyle !== 'curated' && CF.settings.coverStyle !== 'solid') CF.save({ coverStyle: 'curated' });
  }

  function currentTheme(name) {
    const list = CF.covers.list();
    return {
      cf: 'canvas-flow-theme', v: 1, name: name || 'My theme',
      theme: CF.settings.theme, accent: CF.settings.accent,
      covers: list.map((c) => CF.courses[c.id]?.cover || '').filter(Boolean),
    };
  }

  function parseTheme(raw) {
    let obj = raw;
    if (typeof raw === 'string') {
      let t = raw.trim();
      try {
        if (t.startsWith(THEME_PREFIX)) t = decodeURIComponent(escape(atob(t.slice(THEME_PREFIX.length))));
        obj = JSON.parse(t);
      } catch { return null; }
    }
    if (!obj || !['canvas-flow-theme', 'studyroom-theme'].includes(obj.cf) || !Array.isArray(obj.covers)) return null;
    const covers = obj.covers.filter((c) => typeof c === 'string' && COVER_RE.test(c)).slice(0, 60);
    return {
      cf: 'canvas-flow-theme', v: 1,
      name: String(obj.name || 'Shared theme').slice(0, 40),
      theme: (CF.ALL_THEMES ? CF.ALL_THEMES.has(obj.theme) : ['light', 'dark', 'oled', 'campus', 'blossom', 'cozy', 'paper', 'sage'].includes(obj.theme)) ? obj.theme : undefined,
      accent: CF.ACCENTS?.[obj.accent] ? obj.accent : undefined,
      covers,
    };
  }

  const isLocalCover = (c) => typeof c === 'string' && (c.startsWith('data:') || c.startsWith('upload:'));
  const isLinkCover = (c) => typeof c === 'string' && c.startsWith('https:');
  const shareCode = (t) => THEME_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify({ ...t, covers: t.covers.filter((c) => !isLocalCover(c) && !isLinkCover(c)) }))));

  function applyTheme(t) {
    const patch = {};
    if (t.theme) patch.theme = t.theme;
    if (t.accent) patch.accent = t.accent;
    if (Object.keys(patch).length) CF.save(patch);
    applyCovers(t.covers);
  }

  let saved = [];
  const compactPresets = (list) => {
    const out = [];
    let bytes = 0;
    for (const t of list) {
      const clean = { ...t, covers: (t.covers || []).filter((c) => !isLocalCover(c)) };
      const sz = JSON.stringify(clean).length;
      if (bytes + sz > 7200) break; // stay safely under chrome.storage.sync 8 KB/item limit
      out.push(clean);
      bytes += sz;
    }
    return out;
  };
  const loadSaved = () => CF.alive() && Promise.all([
    chrome.storage.local.get({ cfThemes: [] }),
    chrome.storage.sync ? chrome.storage.sync.get({ cfSyncThemes: [] }).catch(() => ({ cfSyncThemes: [] })) : Promise.resolve({ cfSyncThemes: [] }),
  ]).then(([{ cfThemes }, { cfSyncThemes }]) => {
    const local = Array.isArray(cfThemes) ? cfThemes : [];
    const synced = Array.isArray(cfSyncThemes) ? cfSyncThemes : [];
    const seen = new Set(local.map((t) => `${t.name}|${t.theme}|${t.accent}|${(t.covers || []).join(',')}`));
    const merged = [...local];
    for (const t of synced) {
      const sig = `${t.name}|${t.theme}|${t.accent}|${(t.covers || []).join(',')}`;
      if (!seen.has(sig)) { seen.add(sig); merged.push(t); }
    }
    saved = merged.slice(0, 30);
    if (merged.length > local.length && CF.alive()) chrome.storage.local.set({ cfThemes: saved });
    ui.renderThemes?.();
  }).catch(() => {});
  const storeSaved = () => {
    if (!CF.alive()) return;
    chrome.storage.local.set({ cfThemes: saved });
    if (chrome.storage.sync) {
      try { chrome.storage.sync.set({ cfSyncThemes: compactPresets(saved) }).catch?.(() => {}); } catch {}
    }
  };

  function fmtBytes(n) {
    if (!n || n < 1024) return `${n || 0} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function themes(target) {
    const packGrid = h('div', { class: 'packs', role: 'list' });
    const uploadsBox = h('div', { class: 'upload-box' });
    const uploadsGrid = h('div', { class: 'uploads-grid', role: 'list' });
    const uploadsMeta = h('div', { class: 'upload-meta' });
    const uploadsMsg = h('p', { class: 'msg upload-msg', role: 'status' });
    const courseList = h('div', { class: 'courses' });
    const savedList = h('div', { class: 'saved' });
    const msg = h('p', { class: 'msg', role: 'status' });
    let editing = null; // course id with its cover picker open

    const sayUpload = (text, tone) => {
      uploadsMsg.textContent = text || '';
      if (tone) uploadsMsg.dataset.tone = tone;
      else delete uploadsMsg.dataset.tone;
    };

    const uploadInput = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr', tabindex: '-1', 'aria-label': 'Upload your own cover pictures' });
    async function handleUploadFiles(files) {
      if (!files?.length || !CF.covers?.addUploads) return;
      const { added, failed, skipped } = await CF.covers.addUploads(files);
      renderUploads();
      renderCourses();
      if (added.length) {
        const extra = skipped ? ` (Limit is ${CF.covers.MAX_UPLOADS} pictures.)` : failed ? ` (${failed} file${failed === 1 ? '' : 's'} could not be read.)` : '';
        sayUpload(`Saved ${added.length} picture${added.length === 1 ? '' : 's'} on your computer.${extra}`, 'ok');
        CF.notify?.(`Saved ${added.length} cover picture${added.length === 1 ? '' : 's'} on this computer.`);
      } else if (skipped) {
        sayUpload(`You already have ${CF.covers.MAX_UPLOADS} saved pictures. Remove one before adding more.`, 'error');
      } else {
        sayUpload('That file could not be read. Try a JPG, PNG, or WebP image.', 'error');
      }
    }
    uploadInput.addEventListener('change', async () => {
      const files = uploadInput.files;
      if (files?.length) await handleUploadFiles(files);
      uploadInput.value = '';
    });

    const uploadBtn = h('button', { type: 'button', class: 'btn', 'data-k': 'upload-pics', onclick: () => uploadInput.click() },
      icon('upload', 18), h('span', { text: 'Upload pictures' }));
    const applyUploadsBtn = h('button', { type: 'button', class: 'btn btn--primary', 'data-k': 'apply-uploads', hidden: true,
      onclick: () => {
        const list = CF.covers?.uploads?.() || [];
        if (!list.length) return;
        applyCovers(list.map((u) => `upload:${u.id}`));
        CF.save({ tint: 'none' });
        sayUpload(`Applied your pictures across your courses.`, 'ok');
      } }, icon('image', 18), h('span', { text: 'Apply to courses' }));

    uploadsBox.addEventListener('dragover', (e) => { e.preventDefault(); uploadsBox.classList.add('is-drag'); });
    uploadsBox.addEventListener('dragleave', (e) => { if (!uploadsBox.contains(e.relatedTarget)) uploadsBox.classList.remove('is-drag'); });
    uploadsBox.addEventListener('drop', async (e) => {
      e.preventDefault();
      uploadsBox.classList.remove('is-drag');
      if (e.dataTransfer?.files?.length) await handleUploadFiles(e.dataTransfer.files);
    });

    function renderUploads() {
      const list = CF.covers?.uploads?.() || [];
      applyUploadsBtn.hidden = !list.length;
      uploadsGrid.hidden = !list.length;
      if (!list.length) {
        uploadsMeta.replaceChildren(
          h('span', { class: 'upload-privacy' },
            icon('shield', 13),
            h('span', { text: 'Saved only on your computer, never uploaded anywhere.' })));
        uploadsGrid.replaceChildren();
        return;
      }
      const bytes = CF.covers.uploadBytes();
      uploadsMeta.replaceChildren(
        h('span', { class: 'upload-privacy' },
          icon('shield', 13),
          h('span', { text: `${list.length} picture${list.length === 1 ? '' : 's'} · ${fmtBytes(bytes)} saved on this computer` })),
        h('button', { type: 'button', class: 'link-btn upload-clear', onclick: async () => {
          await CF.covers.clearUploads();
          renderUploads();
          renderCourses();
          sayUpload('Cleared saved pictures from this computer.');
        } }, 'Clear all'));
      uploadsGrid.replaceChildren(...list.map((u) => h('div', { class: 'upload-tile', role: 'listitem', title: u.name },
        h('img', { src: u.data, alt: u.name, decoding: 'async' }),
        h('button', {
          type: 'button',
          class: 'upload-tile__del',
          'aria-label': `Remove ${u.name}`,
          title: `Remove ${u.name}`,
          onclick: async () => {
            await CF.covers.removeUpload(u.id);
            renderUploads();
            renderCourses();
            sayUpload(`Removed ${u.name}.`);
          },
        }, icon('close', 12)))));
    }

    uploadsBox.append(
      h('div', { class: 'upload-bar' },
        h('div', { class: 'upload-bar__btns' }, uploadBtn, applyUploadsBtn, uploadInput),
        uploadsMeta),
      uploadsGrid,
      uploadsMsg);

    function renderPacks() {
      const list = CF.covers?.list() || [];
      const cur = list.map((c) => CF.courses[c.id]?.cover || '');
      packGrid.replaceChildren(...packs().map((p) => {
        const on = list.length && cur.every((c, i) => c === p.covers[i % p.covers.length]);
        return h('button', { type: 'button', class: 'pack', role: 'listitem', 'aria-pressed': String(!!on), 'data-k': `pack-${p.id}`,
          onclick: () => { applyCovers(p.covers); CF.save({ tint: ['pastel', 'garden', 'meadow'].includes(p.id) ? p.id : 'none' }); say(`${p.label} applied to ${list.length} course${list.length === 1 ? '' : 's'}.`); } },
        h('span', { class: 'pack__strip' }, p.covers.slice(0, 3).map((c) => thumb(c, null, 'pack__tile'))),
        h('span', { class: 'pack__text' }, h('span', { class: 'pack__name', text: p.label }), h('span', { class: 'pack__desc', text: p.desc })));
      }));
    }

    function picker(id) {
      const set = (cover) => {
        const prev = CF.courses[id]?.cover || '';
        CF.saveCourse(id, { cover });
        if (CF.settings.coverStyle === 'native') CF.save({ coverStyle: 'curated' });
        CF.notify?.('Cover updated.', { draft: true, undo: () => CF.saveCourse(id, { cover: prev }) });
      };
      const myPics = CF.covers?.uploads?.() || [];
      const myGrid = myPics.length ? h('div', { class: 'photos photos--mine', role: 'group', 'aria-label': 'Your uploaded pictures' },
        myPics.map((u) => h('button', { type: 'button', class: 'photo-btn', title: u.name, 'aria-label': `Your picture ${u.name}`,
          'aria-pressed': String(CF.courses[id]?.cover === `upload:${u.id}`), 'data-k': `u${id}-${u.id}`,
          onclick: () => set(`upload:${u.id}`) }, h('span', { class: 'photo-btn__img' }, h('img', { src: u.data, alt: '', decoding: 'async' }))))) : null;
      const presets = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Built-in covers' },
        Object.entries(CF.covers.PRESETS).map(([k, p]) => h('button', { type: 'button', class: 'swatch-btn', title: p.label, 'aria-label': `${p.label} cover`,
          'aria-pressed': String(CF.courses[id]?.cover === `preset:${k}`), 'data-k': `p${id}-${k}`, style: { background: p.css }, onclick: () => set(`preset:${k}`) })));
      const photos = h('div', { class: 'photos', role: 'group', 'aria-label': 'Photos' },
        CF.covers.PHOTO_PACKS.flatMap((p) => p.photos).map((n) => h('button', { type: 'button', class: 'photo-btn', 'aria-label': `Photo ${n}`,
          'aria-pressed': String(CF.courses[id]?.cover === `photo:${n}`), 'data-k': `f${id}-${n}`, onclick: () => set(`photo:${n}`) }, thumb(`photo:${n}`, null, 'photo-btn__img'))));
      const file = h('input', { type: 'file', accept: 'image/*', class: 'sr', tabindex: '-1' });
      file.addEventListener('change', async () => {
        const f = file.files?.[0];
        file.value = '';
        if (!f) return;
        const { added } = await CF.covers.addUploads([f]);
        if (added.length) {
          set(`upload:${added[0].id}`);
          renderUploads();
          renderCourses();
          say('Picture saved on your computer and set as this cover.');
        } else {
          say('That picture could not be read. Try a JPG, PNG, or WebP image.', 'error');
        }
      });
      const url = h('input', { class: 'text', type: 'url', placeholder: 'https://… image link', 'aria-label': 'Image link' });
      url.addEventListener('change', () => {
        const v = url.value.trim();
        if (!v) return;
        if (!/^https:\/\/\S+$/.test(v)) { say('Use an https:// image link.', 'error'); return; }
        set(v);
      });
      return h('div', { class: 'picker' },
        myGrid ? [h('span', { class: 'field__label', text: 'Your photos (saved on this computer)' }), myGrid] : null,
        h('span', { class: 'field__label', text: 'Built-in' }), presets,
        h('span', { class: 'field__label', text: 'Photos' }), photos,
        h('div', { class: 'picker__row' },
          h('button', { type: 'button', class: 'btn', onclick: () => file.click() }, icon('upload', 18), h('span', { text: 'Upload your own' })), file,
          url),
        h('p', { class: 'field__hint', text: 'Uploaded pictures stay saved on your computer and are never sent anywhere.' }),
        h('button', { type: 'button', class: 'link-btn', onclick: () => CF.saveCourse(id, { cover: '' }) }, 'Use the default cover'));
    }

    function renderCourses() {
      const list = CF.covers?.list() || [];
      if (!list.length) { courseList.replaceChildren(h('p', { class: 'field__hint', text: 'Open your Canvas dashboard to see your courses here.' })); return; }
      courseList.replaceChildren(...list.map(({ id, name }) => {
        const c = CF.courses[id] || {};
        const open = editing === id;
        const row = h('div', { class: `course${open ? ' is-open' : ''}` },
          h('div', { class: 'course__main' },
            thumb(c.cover, id, 'course__thumb'),
            h('span', { class: 'course__name', text: c.nickname || name }),
            h('button', { type: 'button', class: 'btn', 'aria-expanded': String(open), 'data-k': `cov${id}`,
              onclick: () => { editing = open ? null : id; renderCourses(); } }, icon('image', 18), h('span', { text: open ? 'Done' : 'Cover' }))),
          open ? picker(id) : null);
        return row;
      }));
    }

    function renderSaved() {
      if (!saved.length) { savedList.replaceChildren(h('p', { class: 'field__hint', text: 'Themes you save or import show up here.' })); return; }
      savedList.replaceChildren(...saved.map((t, i) => h('div', { class: 'saved__row' },
        h('span', { class: 'pack__strip pack__strip--sm' }, t.covers.slice(0, 3).map((c) => thumb(c, null, 'pack__tile'))),
        h('span', { class: 'saved__name', text: t.name }),
        h('button', { type: 'button', class: 'btn', onclick: () => { applyTheme(t); say(`${t.name} applied.`); } }, 'Apply'),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Copy share code for ${t.name}`, title: 'Copy share code',
          onclick: () => copyCode(t) }, icon('share', 15)),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete ${t.name}`, title: 'Delete',
          onclick: () => { saved.splice(i, 1); storeSaved(); renderSaved(); } }, icon('trash', 15)))));
    }

    function say(text, tone) { msg.textContent = text; if (tone) msg.dataset.tone = tone; else delete msg.dataset.tone; if (text && tone !== 'error') CF.notify?.(text, { draft: true }); }

    async function copyCode(t) {
      try {
        await navigator.clipboard.writeText(shareCode(t));
        say(t.covers.some(isLocalCover)
          ? 'Share code copied. Uploaded photos stay on this computer, so they are left out; use Download file to include them.'
          : 'Share code copied. Anyone with StudyRoom can paste it under Import.');
      } catch { say("Couldn't copy. Try Download file instead.", 'error'); }
    }

    const nameIn = h('input', { class: 'text', type: 'text', maxlength: '40', placeholder: 'Theme name', 'aria-label': 'Theme name' });
    const saveBtn = h('button', { type: 'button', class: 'btn btn--primary', onclick: () => {
      const t = currentTheme(nameIn.value.trim() || `Theme ${saved.length + 1}`);
      if (!t.covers.length) { say('Pick a cover for at least one course first.', 'error'); return; }
      saved = [t, ...saved].slice(0, 30); storeSaved(); nameIn.value = ''; renderSaved(); say(`Saved “${t.name}”.`);
    } }, icon('plus', 18), h('span', { text: 'Save current look' }));

    const dl = h('button', { type: 'button', class: 'btn', onclick: () => {
      const t = currentTheme(nameIn.value.trim() || 'My StudyRoom theme');
      t.covers = t.covers.map((c) => (c.startsWith('upload:') ? (CF.covers?.uploadUrl?.(c.slice(7)) || c) : c));
      const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(t, null, 2)], { type: 'application/json' })), download: 'studyroom-theme.json' });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } }, icon('download', 18), h('span', { text: 'Download file' }));
    const copyBtn = h('button', { type: 'button', class: 'btn', onclick: () => copyCode(currentTheme(nameIn.value.trim())) }, icon('copy', 18), h('span', { text: 'Copy share code' }));

    const code = h('textarea', { class: 'text area', rows: '3', placeholder: 'Paste a share code (CFTHEME1:…)', 'aria-label': 'Share code' });
    const importFile = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr', tabindex: '-1' });
    const doImport = (t) => {
      if (!t || !t.covers.length) { say("That doesn't look like a StudyRoom theme.", 'error'); return; }
      saved = [t, ...saved].slice(0, 30); storeSaved(); renderSaved(); applyTheme(t); code.value = '';
      say(`Imported and applied “${t.name}”.`);
    };
    importFile.addEventListener('change', async () => { const f = importFile.files?.[0]; if (f) doImport(parseTheme(await f.text())); importFile.value = ''; });

    // Re-render, keeping keyboard focus on the same control.
    const render = () => {
      if (!target.root) return;
      const k = target.root.activeElement?.dataset?.k;
      renderPacks(); renderUploads(); renderCourses(); renderSaved(); paintEvery();
      if (k) target.root.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
    };
    loadSaved();

    const coverArt = field('Cover art', radios('coverStyle', 'Cover art', COVERS, 'stack', (c) => [
      h('span', { class: `cover-sample cover-sample--${c.id}`, 'aria-hidden': 'true' }),
      h('span', { class: 'seg__text' }, h('span', { text: c.label }), h('span', { class: 'seg__desc', text: c.desc }))]), 'How courses without a pack cover are drawn.', true);
    const stickerTray = h('div', { class: 'seg seg--stickers', role: 'group', 'aria-label': 'Stickers on course covers' },
      Object.entries(CF.art?.STICKER_SETS || { none: { label: 'None' } }).map(([id, v]) => h('label', { class: 'seg__opt' },
        h('input', {
          type: 'checkbox',
          name: 'cf-sticker',
          value: id,
          class: 'seg__input',
          onchange: () => {
            if (id === 'none') { CF.save({ sticker: 'none' }); return; }
            const cur = new Set(CF.art?.parseStickers?.(CF.settings.sticker) || []);
            if (cur.has(id)) cur.delete(id); else cur.add(id);
            const next = [...cur];
            CF.save({ sticker: next.length ? next : 'none' });
          },
        }),
        h('span', { class: 'seg__face' },
          id !== 'none' && CF.art
            ? h('span', { class: 'sticker-sample', style: { background: `${CF.art.sticker(id, 0)} center / contain no-repeat` } })
            : h('span', { class: 'sticker-sample sticker-sample--none', 'aria-hidden': 'true' }, icon('minus', 12)),
          h('span', { class: 'sticker-label', text: v.label })))));
    const stickers = field('Stickers', stickerTray, 'Pick one or mix several. Stickers cycle across your course covers.', true);

    // Shuffle: now, and on its own every hour / day / week.
    const EVERY = [['off', 'Off'], ['hour', 'Hourly'], ['day', 'Daily'], ['week', 'Weekly']];
    const everyPick = h('div', { class: 'pick', role: 'group', 'aria-label': 'Shuffle covers on their own' });
    const paintEvery = () => everyPick.replaceChildren(...EVERY.map(([id, label]) => h('button', { type: 'button', class: 'pick__opt',
      'aria-pressed': String((CF.settings.coverShuffle || 'off') === id), 'data-k': `shuffle-${id}`,
      onclick: () => { CF.save({ coverShuffle: id, ...(id !== 'off' ? { coverShuffledAt: Date.now() } : {}) }); paintEvery(); } }, label)));
    paintEvery();
    const shuffleBtn = h('button', { type: 'button', class: 'btn', 'data-k': 'shuffle-now', onclick: () => { const n = CF.covers.shuffle({ quiet: true }); renderPacks(); renderCourses(); say(n ? `Shuffled covers on ${n} course${n === 1 ? '' : 's'}.` : 'Open your Dashboard first, so StudyRoom can see your courses.'); } },
      icon('shuffle', 15), h('span', { text: 'Shuffle' }));

    // Share / Import sheet inside the Customize dialog.
    const sheet = h('dialog', { class: 'sheet', 'aria-labelledby': 'cf-share-t' },
      h('div', { class: 'sheet__head' },
        h('h3', { class: 'sheet__title', id: 'cf-share-t', text: 'Share your theme' }),
        h('button', { type: 'button', class: 'close', 'aria-label': 'Close', onclick: () => sheet.close() }, icon('close', 15))),
      h('p', { class: 'sheet__hint', text: 'Your theme, accent and covers, as a code or a file. Anyone with StudyRoom can bring it in.' }),
      h('div', { class: 'sheet__row' }, nameIn),
      h('div', { class: 'sheet__row' }, copyBtn, dl, saveBtn),
      h('h4', { class: 'sheet__sub', text: 'Your themes' }), savedList,
      h('h4', { class: 'sheet__sub', id: 'cf-import-t', text: 'Bring in a theme' }), code,
      h('div', { class: 'sheet__row' },
        h('button', { type: 'button', class: 'btn btn--primary', onclick: () => doImport(parseTheme(code.value)) }, 'Import code'),
        h('button', { type: 'button', class: 'btn', onclick: () => importFile.click() }, icon('upload', 18), h('span', { text: 'Import file' })), importFile),
      msg);
    sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
    sheet.addEventListener('cancel', (e) => e.stopPropagation());

    const coversHead = group('Course covers', 'A cover for every course, in Dashboard order. Stock photos: Lorem Picsum (Unsplash license).',
      field('Cover pack', packGrid, null, true),
      field('Your photos', uploadsBox, 'Upload or drop your own pictures to use as covers. Pictures are resized and saved only on your computer, never uploaded anywhere.', true),
      field('Shuffle covers', shuffleBtn, 'New random covers from the pack you use.'),
      field('Shuffle on its own', everyPick, 'New covers when this much time has passed.'));
    const styleGroup = group('Cover style', 'How courses without a pack cover look, and a sticker for each cover.',
      coverArt, stickers);
    coversHead.id = 'cf-sub-covers';
    return { sheet, openShare: () => { sheet.showModal(); nameIn.focus(); }, render,
      coversGroup: coversHead, styleGroup,
      coursesGroup: group('Each course', 'Pick a cover for one course. Pins and nicknames are under Classes.', courseList) };
  }

  /* My classes: unified course list (pin, nickname, professor, meeting times)
     plus a collapsible schedule importer so there is no redundant duplication. */
  const DAYS = [[1, 'M'], [2, 'T'], [3, 'W'], [4, 'Th'], [5, 'F'], [6, 'Sa'], [0, 'Su']];
  const newMeeting = (courseId) => ({ id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, courseId, title: '', days: [], start: '09:00', end: '10:15', room: '' });

  const DAY_ABBR = ['Su', 'M', 'T', 'W', 'Th', 'F', 'Sa'];
  const daysText = (days = []) => [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => DAY_ABBR[d]).join('');
  const t12 = (t = '') => { const [hh, mm] = t.split(':').map(Number); if (Number.isNaN(hh)) return ''; return `${((hh + 11) % 12) + 1}:${String(mm || 0).padStart(2, '0')}`; };
  const ap = (t = '') => (Number(t.slice(0, 2)) >= 12 ? 'pm' : 'am');
  const timeText = (m) => `${t12(m.start)}${ap(m.start) === ap(m.end) ? '' : ap(m.start)}–${t12(m.end)}${ap(m.end)}`;
  const openK = new Set();     // which course cards are expanded in Classes

  function classesSection() {
    const list = h('div', { class: 'klasses' });
    const msg = h('p', { class: 'msg', role: 'status' });
    const say = (t, tone) => { msg.textContent = t; if (tone) msg.dataset.tone = tone; else delete msg.dataset.tone; if (t && tone === 'ok') CF.notify?.(t); };
    const store = () => CF.classes?.list || [];
    const save = (next) => CF.classes?.save(next);
    const patch = (id, p) => save(store().map((m) => (m.id === id ? { ...m, ...p } : m)));
    const clearMsg = h('p', { class: 'msg', role: 'status' });
    const clearRow = h('div', { class: 'group__foot btns', hidden: true });
    const clearBtn = h('button', { type: 'button', class: 'link-btn', onclick: () => { save([]); render(); say(''); clearMsg.textContent = 'Cleared all class times.'; CF.notify?.('Cleared all class times.'); } }, 'Clear all class times');
    clearRow.append(clearBtn, clearMsg);

    function meetingRow(m) {
      const days = h('div', { class: 'days', role: 'group', 'aria-label': 'Meets on' },
        DAYS.map(([d, l]) => h('button', { type: 'button', class: 'day', 'aria-pressed': String(m.days.includes(d)), 'aria-label': ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d],
          onclick: (e) => {
            const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
            e.currentTarget.setAttribute('aria-pressed', String(on));
            const cur = store().find((x) => x.id === m.id)?.days || [];
            patch(m.id, { days: on ? [...new Set([...cur, d])].sort() : cur.filter((x) => x !== d) });
          } }, l)));
      const st = h('input', { class: 'text text--time', type: 'time', value: m.start, 'aria-label': 'Starts', onchange: (e) => patch(m.id, { start: e.target.value }) });
      const en = h('input', { class: 'text text--time', type: 'time', value: m.end, 'aria-label': 'Ends', onchange: (e) => patch(m.id, { end: e.target.value }) });
      const room = h('input', { class: 'text', type: 'text', value: m.room || '', maxlength: '60', placeholder: 'Building & room', 'aria-label': 'Building and room', onchange: (e) => patch(m.id, { room: e.target.value.trim() }) });
      return h('div', { class: 'meet' }, days,
        h('div', { class: 'meet__row' }, st, h('span', { class: 'meet__to', text: 'to' }), en, room,
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remove this meeting time', title: 'Remove', onclick: () => { save(store().filter((x) => x.id !== m.id)); render(); } }, icon('trash', 15))));
    }

    function render() {
      const courses = (CF.data?.favIds || []).map((id) => ({ id, info: CF.courseById?.(id) })).filter((c) => c.info);
      const meetings = store();
      clearRow.hidden = !meetings.length;
      const cards = courses.map(({ id, info }) => {
        const c = CF.courses[id] || {};
        const nick = h('input', { class: 'text', type: 'text', value: c.nickname || '', maxlength: '60', placeholder: info.name || 'Course name', 'aria-label': `Name for ${info.name}`,
          onchange: (e) => CF.saveCourse(id, { nickname: e.target.value.trim() }) });
        const prof = h('input', { class: 'text', type: 'text', value: c.prof || '', maxlength: '60', placeholder: info.teacher || 'Professor', 'aria-label': `Professor for ${info.name}`,
          onchange: (e) => CF.saveCourse(id, { prof: e.target.value.trim() }) });
        const mine = meetings.filter((m) => m.courseId === id);
        const isOpen = openK.has(id);
        const bodyId = `cf-klass-${id}`;
        const label = c.nickname || CF.shortCode?.(info.code || info.name) || info.name;
        const summary = [
          mine.map((m) => `${daysText(m.days)} ${CF.classes?.label ? timeText(m) : ''}`.trim()).join(', ') || 'No class times yet',
          mine.find((m) => m.room)?.room, c.prof].filter(Boolean).join(' · ');
        const pinBtn = h('button', {
          type: 'button',
          class: `icon-btn klass__pin${c.pinned ? ' is-pinned' : ''}`,
          'aria-pressed': String(!!c.pinned),
          'aria-label': c.pinned ? `Unpin ${label}` : `Pin ${label} to top of Dashboard`,
          title: c.pinned ? 'Pinned to Dashboard (click to unpin)' : 'Pin to top of Dashboard',
          'data-k': `pin${id}`,
          onclick: (e) => {
            e.stopPropagation();
            const was = !!c.pinned;
            CF.saveCourse(id, { pinned: !was });
            CF.notify?.(was ? `Unpinned ${label}.` : `Pinned ${label} to your Dashboard.`, { draft: true, undo: () => CF.saveCourse(id, { pinned: was }) });
            render();
          },
        }, icon('pin', 15));
        return h('div', { class: `klass${isOpen ? ' is-open' : ''}` },
          h('div', { class: 'klass__top' },
            h('button', { type: 'button', class: 'klass__head', 'aria-expanded': String(isOpen), 'aria-controls': bodyId,
              onclick: () => { if (isOpen) openK.delete(id); else openK.add(id); render(); } },
              thumb(c.cover, id, 'klass__thumb'),
              h('span', { class: 'klass__title' },
                h('span', { class: 'klass__code', text: label }),
                h('span', { class: 'klass__sum', text: summary })),
              h('span', { class: 'klass__chev', 'aria-hidden': 'true' }, icon('down', 15))),
            pinBtn),
          isOpen ? h('div', { class: 'klass__body', id: bodyId },
            h('div', { class: 'klass__grid' },
              h('label', { class: 'klass__field' }, h('span', { class: 'klass__flabel', text: 'Nickname' }), nick),
              h('label', { class: 'klass__field' }, h('span', { class: 'klass__flabel', text: 'Professor' }), prof)),
            mine.map(meetingRow),
            h('button', { type: 'button', class: 'link-btn', onclick: () => { save([...store(), newMeeting(id)]); render(); } },
              mine.length ? '+ Add another time (lab, section)' : '+ Add class time')) : null);
      });
      const others = meetings.filter((m) => !m.courseId || !courses.some((c) => c.id === m.courseId));
      list.replaceChildren(...cards,
        others.length ? h('div', { class: 'klass is-open' }, h('div', { class: 'klass__head' }, h('span', { class: 'klass__code', text: 'Other' })),
          h('div', { class: 'klass__body' }, others.map((m) => h('div', { class: 'meet-wrap' },
            h('input', { class: 'text', type: 'text', value: m.title || '', placeholder: 'Class name', 'aria-label': 'Class name', onchange: (e) => patch(m.id, { title: e.target.value.trim() }) }),
            meetingRow(m))))) : '',
        courses.length ? '' : h('p', { class: 'field__hint', text: 'Open your Canvas dashboard once so your courses show up here.' }));
    }
    ui.renderClasses = render;

    const paste = h('textarea', { class: 'text area', rows: '3', 'aria-label': 'Paste your class schedule',
      placeholder: 'INLS 778  MW  9:30-10:45am  Manning 208\nINLS 613  TTh  2:00-3:15pm  Carolina Hall 220' });
    const read = h('button', { type: 'button', class: 'btn btn--primary', onclick: () => {
      const found = CF.classes?.parse(paste.value) || [];
      if (!found.length) { say('No class times found. Each line needs days (like MW or TTh) and a time range (like 9:30-10:45).', 'error'); return; }
      save([...store(), ...found]); paste.value = ''; render();
      say(`Added ${found.length} meeting time${found.length === 1 ? '' : 's'}.`, 'ok');
    } }, 'Add times');
    const icsIn = h('input', { type: 'file', accept: '.ics,text/calendar', class: 'sr', tabindex: '-1' });
    icsIn.addEventListener('change', async () => {
      const f = icsIn.files?.[0]; icsIn.value = '';
      if (!f) return;
      const found = CF.classes?.parseIcs(await f.text()) || [];
      if (!found.length) { say('No weekly classes found in that file.', 'error'); return; }
      save([...store(), ...found]); render();
      say(`Imported ${found.length} weekly class${found.length === 1 ? '' : 'es'}.`, 'ok');
    });

    return section('classes', 'Classes', 'book',
      group('Your courses', 'Pin courses to the top of your Dashboard, or expand a class to set its times, room, professor, and nickname.',
        list,
        clearRow),
      group('Import schedule', 'Bulk-add weekly class times from text or a calendar file. Saved on your computer.',
        h('details', { class: 'tool disclose' },
          h('summary', { class: 'disclose__sum' }, h('span', { class: 'tool__title', text: 'Paste schedule or import .ics file' }), icon('down', 15)),
          h('div', { class: 'disclose__body' },
            paste,
            h('div', { class: 'btns' }, read,
              h('button', { type: 'button', class: 'btn', onclick: () => icsIn.click() }, icon('upload', 18), h('span', { text: 'Import .ics' })), icsIn),
            msg))));
  }

  /* About (ⓘ in top bar and About in Settings): standalone modal dialog so
     users can read legal/privacy info or send feedback from anywhere. */
  const aui = {};
  function buildAbout() {
    const { root } = CF.mountHost('cf-about', ['styles/drawer.css', 'styles/controls.css'], (host) => document.body.append(host));
    const v = (() => { try { return chrome.runtime.getManifest().version; } catch { return ''; } })();
    const dlg = h('dialog', { class: 'about-dlg', 'aria-labelledby': 'cf-about-t' },
      h('div', { class: 'about-dlg__head' },
        h('span', { class: 'head__mark', 'aria-hidden': 'true' }, h('span', { class: 'sr-mark' }, 'sr', h('span', { class: 'sr-dot', text: '.' }))),
        h('div', {},
          h('h3', { class: 'about-dlg__title', id: 'cf-about-t', text: 'StudyRoom for Canvas' }),
          h('p', { class: 'about-dlg__ver', text: v ? `Version ${v}` : '' })),
        h('button', { type: 'button', class: 'close', 'aria-label': 'Close about dialog', onclick: () => dlg.close() }, icon('close', 15))),
      h('div', { class: 'about-support' },
        h('p', { class: 'about-support__text', text: 'I built StudyRoom to keep Canvas calmer and easier to use, with no paywalls or ads. If something looks off or you have an idea, send feedback anytime.' }),
        h('div', { class: 'about-actions' },
          CF.FEEDBACK_URL
            ? h('a', { class: 'btn btn--primary about-feedback', href: `${CF.FEEDBACK_URL}${v ? `?v=${encodeURIComponent(v)}` : ''}`, target: '_blank', rel: 'noopener noreferrer' }, icon('edit', 15), h('span', { text: 'Report a bug or feedback' }))
            : null,
          h('button', { type: 'button', class: 'btn about-tour', onclick: () => { dlg.close(); CF.startTour?.(); } }, icon('compass', 15), h('span', { text: 'Take a tour' })),
          CF.SITE_URL
            ? h('a', { class: 'btn btn--ghost about-site', href: CF.SITE_URL, target: '_blank', rel: 'noopener noreferrer' }, h('span', { text: 'Website' }))
            : null)),
      h('div', { class: 'about-legal' },
        h('p', { class: 'about-legal__h', text: 'Disclaimer & Privacy' }),
        h('p', { class: 'about', text: 'I made this on my own. It is not affiliated with, endorsed by, or supported by Instructure, Inc. (Canvas LMS) or any school. Theme names and colors do not represent any university.' }),
        h('p', { class: 'about', text: 'No account is needed, and no data is ever collected. Grades, classes, and activity stay on your computer and are never shared anywhere. Your themes and settings can sync through your Chrome profile, while uploaded photos, personal dates, and class times stay only on this device. Photo cover packs load their pictures from Lorem Picsum (Unsplash license) without cookies or referrers.' }),
        h('p', { class: 'about', text: 'StudyRoom is shared “as is” with no warranty. Always double-check official deadlines, announcements, and grades directly in Canvas. Turning StudyRoom OFF brings back regular Canvas right away.' })));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    root.append(dlg);
    aui.root = root;
    aui.dlg = dlg;
  }

  function openAbout() {
    if (!document.body) return;
    CF.tour?.hidePrompt?.();
    if (!aui.dlg?.isConnected) buildAbout();
    if (aui.dlg.open) return;
    const showAbout = () => {
      aui.dlg.showModal();
      aui.dlg.querySelector('.close')?.focus();
    };
    const host = document.getElementById('cf-about');
    if (host?.style.visibility === 'hidden') {
      host.shadowRoot.querySelector('link')?.addEventListener('load', () => { if (!aui.dlg.open) showAbout(); }, { once: true });
      return;
    }
    showAbout();
  }

  const JUMPS = [
    ['theme', 'Appearance', 'palette'],
    ['covers', 'Covers', 'image'],
    ['dashboard', 'Dashboard', 'grid'],
    ['classes', 'Classes', 'book'],
    ['schedule', 'Schedule', 'calendar'],
    ['focus', 'Focus', 'timer'],
  ];

  /* ---------- Drawer ---------- */

  function build() {
    const { root } = CF.mountHost('cf-settings', ['styles/drawer.css', 'styles/controls.css'], (host) => document.body.append(host));
    ui.toggles = [];
    ui.t = themes(ui);
    ui.renderThemes = ui.t.render;

    const search = h('input', {
      type: 'search',
      class: 'big-search',
      placeholder: 'Search settings',
      'aria-label': 'Search settings',
      oninput: () => filter(search.value),
      onkeydown: (e) => { if (e.key === 'Escape' && search.value) { e.stopPropagation(); e.preventDefault(); search.value = ''; filter(''); } },
    });
    const searchHero = h('div', { class: 'settings-search' },
      h('label', { class: 'searchbar' }, icon('search', 20), search));

    const body = h('div', { class: 'body', tabindex: '-1' },
      searchHero,
      themeSection(),
      coversSection(),
      dashboardSection(),
      classesSection(),
      schedule(),
      focus());

    // macOS sidebar: one item per section, icon + label, with a
    // pill-shaped active indicator.
    const nav = h('nav', { class: 'side', 'aria-label': 'Preference sections' },
      JUMPS.map(([id, label, ic]) => h('button', {
        type: 'button',
        class: 'side__btn',
        'data-sect': id,
        onclick: () => { if (search.value) { search.value = ''; filter(''); } go(id); },
      },
      icon(ic, 20),
      h('span', { class: 'side__label', text: label }))),
      // Credit at the foot of the sidebar: where the look comes from.
      h('p', { class: 'side__credit' },
        'StudyRoom Desk design, built on ideas from ',
        h('a', { href: 'https://m3.material.io/', target: '_blank', rel: 'noopener noreferrer', text: 'Material You' })));

    const tourBtn = h('button', {
      type: 'button',
      class: 'icon-btn side__tour',
      'aria-label': 'Take a tour',
      title: 'Take a tour',
      onclick: () => { if (ui.drawer?.open) ui.drawer.close(); CF.startTour?.(); },
    }, icon('compass', 20));
    const aboutBtn = h('button', {
      type: 'button',
      class: 'icon-btn side__info',
      'aria-haspopup': 'dialog',
      'aria-label': 'About StudyRoom',
      title: 'About StudyRoom',
      onclick: () => openAbout(),
    }, icon('info', 20));

    // Master switch in the top right
    const master = CF.onoff({ checked: true, cls: 'master', label: 'StudyRoom', onclick: () => CF.save({ enabled: !CF.settings.enabled }) });
    master.title = 'Off restores plain Canvas instantly';

    const drawer = h('dialog', { class: 'drawer', 'aria-labelledby': 'cf-drawer-title' },
      h('header', { class: 'head' },
        h('button', { type: 'button', class: 'close', 'aria-label': 'Close preferences', onclick: close }, icon('close', 20)),
        h('h2', { class: 'head__title', id: 'cf-drawer-title', text: 'Settings' }),
        h('div', { class: 'head__actions' },
          tourBtn,
          aboutBtn,
          h('span', { class: 'head__master' }, h('span', { class: 'head__master-label', 'aria-hidden': 'true', text: 'StudyRoom' }), master))),
      h('p', { class: 'off-note', role: 'status', text: 'StudyRoom is off. Canvas looks exactly as it does without the extension.' }),
      h('div', { class: 'frame' }, nav, body), ui.t.sheet);

    // Click on the backdrop (outside the panel) closes.
    drawer.addEventListener('click', (e) => { if (e.target === drawer) close(); });
    drawer.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    drawer.addEventListener('close', () => {
      if (CF.active) CF.focusTrigger?.();
      else document.getElementById('cf-settings')?.remove(); // Flow is off: leave nothing behind
    });

    root.append(drawer);
    Object.assign(ui, { root, drawer, body, master, nav });
    go(ui.current || 'theme', true);
    sync();
  }

  // Search: show every section, keep only the rows whose words match.
  // This filters Flow's own settings; it never touches Canvas.
  function filter(raw) {
    const q = raw.trim().toLowerCase();
    const { root, drawer, body } = ui;
    if (!root) return;
    root.querySelectorAll('[data-cf-miss]').forEach((el) => el.removeAttribute('data-cf-miss'));
    root.querySelector('.search-empty')?.remove();
    drawer.classList.toggle('is-searching', !!q);
    if (!q) { go(ui.current || 'theme', true); return; }
    let any = false;
    for (const [k] of JUMPS) {
      const sect = root.getElementById(`cf-sect-${k}`);
      if (!sect) continue;
      sect.hidden = false;
      let hit = false;
      for (const g of sect.querySelectorAll('.group')) {
        const titleHit = g.querySelector('.group__head')?.textContent.toLowerCase().includes(q);
        let rows = 0;
        for (const r of g.querySelectorAll(':scope > .group__body > *')) {
          const ok = titleHit || r.textContent.toLowerCase().includes(q);
          if (ok) rows++; else r.setAttribute('data-cf-miss', '');
        }
        if (!rows) g.setAttribute('data-cf-miss', ''); else hit = true;
      }
      for (const f of sect.querySelectorAll(':scope > .field, :scope > .row')) {
        if (f.textContent.toLowerCase().includes(q)) hit = true; else f.setAttribute('data-cf-miss', '');
      }
      if (!hit) sect.setAttribute('data-cf-miss', ''); else any = true;
    }
    for (const b of ui.nav.querySelectorAll('.side__btn')) b.removeAttribute('aria-current');
    if (!any) {
      const empty = h('p', { class: 'search-empty', role: 'status', text: `No settings match “${raw.trim()}”.` });
      const searchHero = body.querySelector('.settings-search');
      if (searchHero) searchHero.after(empty); else body.prepend(empty);
    }
    body.scrollTop = 0;
  }

  // One section at a time; the left nav marks the current one.
  function go(id, quiet) {
    if (id === 'appearance') id = 'theme';
    if (!ui.root || !JUMPS.some(([k]) => k === id)) return;
    ui.current = id;
    for (const [k] of JUMPS) {
      const el = ui.root.getElementById(`cf-sect-${k}`);
      if (el) el.hidden = k !== id;
    }
    for (const b of ui.nav.querySelectorAll('.side__btn')) {
      if (b.dataset.sect === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    ui.body.scrollTop = 0;
    if (id === 'classes') ui.renderClasses?.();
    if (id === 'covers' || id === 'theme') ui.renderThemes?.();
    if (!quiet && ui.drawer?.open) ui.body.focus({ preventScroll: true });
  }

  function sync() {
    if (!ui.drawer?.isConnected) return;
    if (CF.active) document.getElementById('cf-settings')?.setAttribute('data-cf', '');
    const s = CF.settings;
    for (const input of ui.root.querySelectorAll('input[type=radio]')) {
      input.checked = String(s[input.name.slice(3)]) === input.value;
    }
    const activeStickers = new Set(CF.art?.parseStickers?.(s.sticker) || []);
    for (const cb of ui.root.querySelectorAll('input[type=checkbox][name="cf-sticker"]')) {
      cb.checked = cb.value === 'none' ? activeStickers.size === 0 : activeStickers.has(cb.value);
    }
    for (const { btn, get } of ui.toggles) btn.setAttribute('aria-checked', String(!!get()));
    if (ui.current === 'covers' || ui.current === 'theme') ui.renderThemes?.();
    if (ui.accentPick) { ui.accentPick.value = s.accentCustom || '#e26d9a'; ui.accentPick.parentElement.style.setProperty('--pick', s.accentCustom || '#e26d9a'); }
    if (ui.crunch) ui.crunch.value = s.focusCourse || '';
    if (ui.school && ui.root.activeElement !== ui.school) {
      ui.school.value = s.school || '';
      ui.school.placeholder = s.school ? '' : (CF.schoolName?.() || '');
    }
    ui.master.setAttribute('aria-checked', String(s.enabled));
    ui.drawer.classList.toggle('is-off', !s.enabled);
    if (ui.current === 'classes' && !ui.root.activeElement?.closest?.('.klass__body')) ui.renderClasses?.();
  }

  function show(sectionId) {
    ui.renderMine?.();
    ui.drawer.classList.remove('is-closing');
    go(sectionId || 'theme', true);
    ui.drawer.showModal();
    ui.body.scrollTop = 0;
    // Start keyboard focus on the current section in the nav, never on the
    // ON/OFF switch (Enter there would turn StudyRoom off).
    ui.nav.querySelector('[aria-current]')?.focus();
  }

  function open(sectionId) {
    if (!document.body) return;
    CF.tour?.hidePrompt?.();
    if (typeof sectionId !== 'string') sectionId = null;
    if (sectionId === 'themes') sectionId = 'theme';
    // Course lists in the Schedule tools are built at build time; rebuild if
    // the data arrived later.
    if (ui.drawer?.isConnected && !ui.drawer.open && ui.builtWithCourses !== (CF.data?.favIds || []).length) {
      document.getElementById('cf-settings')?.remove();
      ui.drawer = null;
    }
    if (!ui.drawer?.isConnected) { build(); ui.builtWithCourses = (CF.data?.favIds || []).length; }
    if (ui.drawer.open) { if (sectionId) go(sectionId); return; }
    ui.builtWithCourses = (CF.data?.favIds || []).length;
    const host = document.getElementById('cf-settings');
    if (host?.style.visibility === 'hidden') {
      // Styles still loading (first open right after page load): wait for them.
      host.shadowRoot.querySelector('link')?.addEventListener('load', () => { if (!ui.drawer.open) show(sectionId); }, { once: true });
      return;
    }
    show(sectionId);
  }

  // Slide out, then close (instant with reduced motion).
  function close() {
    const d = ui.drawer;
    if (!d?.open || d.classList.contains('is-closing')) return;
    const reduce = CF.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { d.close(); return; }
    d.classList.add('is-closing');
    setTimeout(() => { d.classList.remove('is-closing'); if (d.open) d.close(); }, 200);
  }

  CF.openSettings = open;
  // Customize (Dashboard toolbar) opens the same window at Appearance.
  CF.openCustomize = () => open('theme');
  CF.openAbout = openAbout;
  CF.toggleSettings = () => (ui.drawer?.open ? close() : open());

  CF.on('apply', sync);
  CF.on('uploads', () => ui.renderThemes?.());
  // Build the (closed) drawer once the page is idle, so its stylesheet is
  // loaded and the first open is instant and fully styled.
  CF.on('apply', () => {
    if (ui.drawer?.isConnected) return;
    (window.requestIdleCallback || setTimeout)(() => {
      if (CF.active && !ui.drawer?.isConnected && document.body) { build(); ui.builtWithCourses = (CF.data?.favIds || []).length; }
    }, { timeout: 2000 });
  });
  // Off: the drawer is removed with everything else, unless it is open right
  // now (the user just flipped the master switch inside it), in which case it
  // stays up showing OFF so they can flip it back.
  CF.on('teardown', () => {
    if (aui.dlg?.open) aui.dlg.close();
    aui.dlg = null;
    if (ui.drawer?.open) {
      document.getElementById('cf-settings')?.removeAttribute('data-cf');
      queueMicrotask(sync);
    }
  });

  // Popup "Open settings"
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'canvasflow:open') open();
  });
})();
