// StudyRoom: deadlines. The docked right inspector on the Dashboard.
//
// Reads /api/v1/planner/items (same source as Canvas's own To Do, and it knows
// what's already submitted) and merges in dates the student added themselves
// (chrome.storage.local cfEvents: typed in, or pasted from a syllabus).
//   #cf-deadlines  two boxed sections:
//                    Schedule  [⇥]  [+ Add / Sync schedule]  mini month calendar
//                    Up next   Due Soon / This Week / Later accordions
// v4 removed the horizontal week strip: the month calendar does that job.
// CF.schedule is the API the settings drawer's "Schedule & syllabi" tools use.
// The top bar's [Schedule] button (app-shell.js) collapses and reopens the panel.
// Canvas's native To Do list is only hidden (body.cf-deadlines-ready) once our
// list has loaded, so if the API fails the native one stays.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.deadlineEngine) return;
  CF.deadlineEngine = true;

  const { h, icon } = CF;
  const HOUR = 3600e3;
  const DAY = 24 * HOUR;
  const TYPES = new Set(['assignment', 'quiz', 'discussion_topic', 'wiki_page', 'planner_note', 'assessment_request', 'sub_assignment']);

  let items = null;
  let loadedAt = 0;
  let loading = null;
  let failed = false;
  let dayFilter = null; // 'YYYY-MM-DD'
  let monthOffset = 0;  // mini calendar: 0 = this month
  const open = { soon: true, week: true, later: false };
  let canvasItems = null; // planner items only
  let events = [];        // the student's own dates: { id, title, due (ISO), courseId }

  /* ---------- Data ---------- */

  async function load(force) {
    if (loading) return loading;
    if (!force && items && Date.now() - loadedAt < Math.min(5, CF.settings.syncEvery || 30) * 60e3) return items;
    const start = new Date(Date.now() - 14 * DAY).toISOString();
    const end = new Date(Date.now() + 60 * DAY).toISOString();
    // Other pages reuse a recent copy (this tab only) so the reminder banner
    // doesn't ask Canvas again on every page.
    if (!force && !canvasItems) {
      try {
        const c = JSON.parse(sessionStorage.getItem('cfPlanner') || 'null');
        if (c && Date.now() - c.at < 5 * 60e3) {
          canvasItems = c.list.map((it) => ({ ...it, due: new Date(it.due) }));
          merge(); loadedAt = c.at;
          return items;
        }
      } catch { /* ignore */ }
    }
    loading = (async () => {
      try {
        const raw = await CF.api(`/api/v1/planner/items?start_date=${encodeURIComponent(start)}&end_date=${encodeURIComponent(end)}&per_page=100`, { pages: 5 });
        canvasItems = raw
          .filter((it) => TYPES.has(it.plannable_type))
          .filter((it) => !it.planner_override?.marked_complete)
          .filter((it) => !(it.submissions && (it.submissions.submitted || it.submissions.excused || it.submissions.graded)))
          .map((it) => ({
            id: `${it.plannable_type}-${it.plannable_id}`,
            title: it.plannable?.title || it.plannable?.name || 'Untitled',
            due: new Date(it.plannable?.due_at || it.plannable?.todo_date || it.plannable_date),
            courseId: it.course_id ? String(it.course_id) : '',
            course: it.context_name || '',
            url: it.html_url || '#',
          }))
          .filter((it) => !Number.isNaN(it.due.getTime()));
        merge();
        loadedAt = Date.now();
        failed = false;
        try { sessionStorage.setItem('cfPlanner', JSON.stringify({ at: loadedAt, list: canvasItems })); } catch { /* full or blocked */ }
      } catch {
        failed = true;
      } finally {
        loading = null;
      }
      return items;
    })();
    return loading;
  }

  function merge() {
    if (!canvasItems) return;
    const mine = events.map((e) => {
      const info = e.courseId ? CF.courseById?.(e.courseId) : null;
      return { id: e.id, title: e.title, due: new Date(e.due), courseId: e.courseId || '', course: info?.code || info?.name || '', url: '', custom: true };
    }).filter((it) => !Number.isNaN(it.due.getTime()));
    items = [...canvasItems, ...mine].sort((a, b) => a.due - b.due);
  }

  /* ---------- Weekly class meetings (CF.classes) ----------
     chrome.storage.local cfClasses: [{ id, courseId, title, days:[0-6],
     start:'HH:MM', end:'HH:MM', room }]. Professor names and course
     nicknames live on the course (CF.courses[id].prof / .nickname). */

  let classes = [];
  async function loadClasses() {
    if (!CF.alive()) return;
    const { cfClasses } = await chrome.storage.local.get('cfClasses').catch(() => ({}));
    classes = Array.isArray(cfClasses) ? cfClasses : [];
    (CF.renderRail?.(), CF.renderTopBar?.());
  }
  function saveClasses(next) {
    classes = next;
    if (CF.alive()) chrome.storage.local.set({ cfClasses: classes });
    renderAll();
    (CF.renderRail?.(), CF.renderTopBar?.());
  }

  const DAY_WORDS = [['thurs', 4], ['tues', 2], ['thur', 4], ['mon', 1], ['tue', 2], ['wed', 3], ['thu', 4], ['fri', 5], ['sat', 6], ['sun', 0],
    ['th', 4], ['tu', 2], ['sa', 6], ['su', 0], ['m', 1], ['t', 2], ['w', 3], ['r', 4], ['f', 5]];
  // "MWF", "TTh", "TuTh", "Mon/Wed" → [1,3,5]; null if the token isn't days.
  function readDays(tok) {
    let t = tok.toLowerCase().replace(/[\/,.&+-]/g, '');
    if (!t || t.length > 14) return null;
    const out = new Set();
    while (t) {
      const hit = DAY_WORDS.find(([w]) => t.startsWith(w));
      if (!hit) return null;
      out.add(hit[1]);
      t = t.slice(hit[0].length);
    }
    return out.size ? [...out].sort() : null;
  }
  const hhmm = (h24, m) => `${String(h24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
  const to24 = (h, ap, guessPm) => {
    h = Number(h);
    if (ap) return (h % 12) + (/p/i.test(ap) ? 12 : 0);
    return guessPm && h >= 1 && h <= 7 ? h + 12 : h;     // "1:25-2:15" means afternoon
  };

  function matchCourse(text) {
    const norm = (x) => (x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const hay = norm(text);
    for (const id of CF.data?.favIds || []) {
      const c = CF.courseById?.(id);
      const code = CF.shortCode?.(c?.code || c?.name || '') || '';
      if (code && hay.includes(norm(code))) return { id, code };
    }
    return null;
  }

  // One meeting per line: "INLS 778  MW  9:30-10:45am  Manning 208"
  function parseClasses(text) {
    const out = [];
    for (const raw of String(text || '').split(/\n+/)) {
      let line = raw.trim();
      if (!line) continue;
      const tm = line.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?/i);
      if (!tm) continue;
      const endAp = tm[6] || tm[3];
      const sh = to24(tm[1], tm[3] || (endAp && Number(tm[1]) <= Number(tm[4]) ? endAp : ''), true);
      const eh = to24(tm[4], endAp, true);
      line = line.replace(tm[0], ' ');
      let days = null;
      const rest = [];
      for (const tok of line.split(/\s+/)) {
        const d = !days && readDays(tok);
        if (d) days = d; else rest.push(tok);
      }
      if (!days) continue;
      const course = matchCourse(rest.join(' '));
      let leftover = rest.join(' ');
      if (course) leftover = leftover.replace(new RegExp(course.code.replace(/\s+/g, '\\s*'), 'i'), ' ');
      leftover = leftover.replace(/\s{2,}/g, ' ').replace(/^[\s,–—:-]+|[\s,–—:-]+$/g, '');
      out.push({ id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, courseId: course?.id || '',
        title: course ? '' : leftover.split(/\s{2,}| - /)[0].slice(0, 60), days, start: hhmm(sh, tm[2]), end: hhmm(eh, tm[5]),
        room: course ? leftover.slice(0, 60) : '' });
    }
    return out;
  }

  // Weekly events from a calendar file (.ics) with RRULE BYDAY.
  function parseClassIcs(text) {
    const out = [];
    const unfolded = String(text || '').replace(/\r?\n[ \t]/g, '');
    const BY = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
    for (const ev of unfolded.split('BEGIN:VEVENT').slice(1)) {
      const get = (k) => ev.match(new RegExp(`^${k}[^:\\n]*:(.*)$`, 'm'))?.[1]?.trim() || '';
      const rule = get('RRULE');
      if (!/FREQ=WEEKLY/i.test(rule)) continue;
      const days = (rule.match(/BYDAY=([A-Z,]+)/i)?.[1] || '').split(',').map((d) => BY[d.toUpperCase().slice(-2)]).filter((d) => d != null);
      const st = get('DTSTART').match(/T(\d{2})(\d{2})/); const en = get('DTEND').match(/T(\d{2})(\d{2})/);
      if (!days.length || !st || !en) continue;
      const summary = get('SUMMARY').replace(/\\,/g, ',');
      const course = matchCourse(summary);
      out.push({ id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, courseId: course?.id || '',
        title: course ? '' : summary.slice(0, 60), days: [...new Set(days)].sort(), start: `${st[1]}:${st[2]}`, end: `${en[1]}:${en[2]}`,
        room: get('LOCATION').replace(/\\,/g, ',').slice(0, 60) });
    }
    return out;
  }

  CF.classes = {
    get list() { return classes; },
    today: () => todayClasses(),
    save: saveClasses,
    parse: parseClasses,
    parseIcs: parseClassIcs,
    label(m) { return (m.courseId && (CF.displayName?.(m.courseId, null) || CF.shortCode?.(CF.courseById?.(m.courseId)?.code || CF.courseById?.(m.courseId)?.name || ''))) || m.title || 'Class'; },
  };

  const minOf = (t) => { const [a, b] = String(t).split(':').map(Number); return a * 60 + (b || 0); };
  const tFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const clock = (t) => { const d = new Date(); d.setHours(...t.split(':').map(Number), 0, 0); return tFmt.format(d).replace(/\s?([AP]M)$/i, (m, x) => x.toLowerCase()); };

  // Today's classes for the left menu: the ones still to come (or on now).
  function todayClasses() {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const today = classes.filter((m) => m.days?.includes(now.getDay())).sort((a, b) => minOf(a.start) - minOf(b.start));
    return {
      any: classes.length > 0,
      total: today.length,
      list: today.filter((m) => minOf(m.end) > nowMin).map((m) => {
        const live = minOf(m.start) <= nowMin;
        const wait = minOf(m.start) - nowMin;
        return {
          id: m.id, courseId: m.courseId, title: CF.classes.label(m), room: m.room || '',
          prof: m.courseId ? CF.courses[m.courseId]?.prof || '' : '',
          start: clock(m.start), end: clock(m.end), live,
          soon: !live && wait <= 90 ? `in ${wait} min` : '',
        };
      }),
    };
  }

  /* ---------- The student's own dates (CF.schedule) ---------- */

  async function loadEvents() {
    if (!CF.alive()) return;
    const { cfEvents } = await chrome.storage.local.get('cfEvents').catch(() => ({}));
    events = Array.isArray(cfEvents) ? cfEvents : [];
    merge();
  }

  function saveEvents(next) {
    events = next;
    if (CF.alive()) chrome.storage.local.set({ cfEvents: events });
    merge();
    renderAll();
  }

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  // A date with no year belongs to the nearest sensible year: within the last
  // two months counts as this year, anything earlier rolls to next year.
  function withYear(month, day, year) {
    if (year) return new Date(year < 100 ? 2000 + year : year, month, day);
    const now = new Date();
    let d = new Date(now.getFullYear(), month, day);
    if (d < new Date(now.getTime() - 60 * DAY)) d = new Date(now.getFullYear() + 1, month, day);
    return d;
  }

  // One line of a syllabus → { title, due } or null.
  // Understands "Oct 3", "October 3rd, 2026", "10/3", "10/3/26", "Mon 10/3"
  // and an optional time ("11:59 pm", "9:30am", "noon").
  function parseLine(line) {
    const text = line.replace(/\s+/g, ' ').trim();
    if (text.length < 4) return null;
    let date = null;
    let m = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i);
    if (m) date = withYear(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), Number(m[2]), m[3] && Number(m[3]));
    if (!date) {
      m = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
      if (m && Number(m[1]) <= 12 && Number(m[2]) <= 31) date = withYear(Number(m[1]) - 1, Number(m[2]), m[3] && Number(m[3]));
    }
    if (!date || Number.isNaN(date.getTime())) return null;
    let hours = 23; let mins = 59;
    const t = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i) || (/\bnoon\b/i.test(text) && ['', '12', '00', 'pm']);
    if (t) {
      hours = Number(t[1]) % 12 + (/^p/i.test(t[3]) ? 12 : 0);
      mins = Number(t[2] || 0);
    }
    date.setHours(hours, mins, 0, 0);
    const title = text
      .replace(m[0], ' ')
      .replace(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/ig, ' ')
      .replace(/\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\.?,?\s/ig, ' ')
      .replace(/\b(due|by|at|noon)\b:?/ig, ' ')
      .replace(/^[\s\-–—:|,.•*]+|[\s\-–—:|,.•*]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!title) return null;
    return { title: title.slice(0, 120), due: date };
  }

  const uid = () => `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const icsEsc = (s) => String(s).replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const icsDate = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  CF.schedule = {
    get events() { return events.slice(); },
    add(list) {
      const clean = list.map((e) => ({ id: uid(), title: String(e.title).slice(0, 120), due: new Date(e.due).toISOString(), courseId: e.courseId || '' }))
        .filter((e) => e.title && !Number.isNaN(Date.parse(e.due)));
      saveEvents([...events, ...clean]);
      return clean.length;
    },
    remove(id) { saveEvents(events.filter((e) => e.id !== id)); },
    parse(text) { return String(text || '').split(/\r?\n/).map(parseLine).filter(Boolean).slice(0, 100); },
    async refresh() { await load(true); renderAll(); },
    // Everything upcoming (Canvas + own dates) as an .ics file, built locally.
    ics() {
      const now = icsDate(new Date());
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StudyRoom//Schedule//EN', 'CALSCALE:GREGORIAN'];
      for (const it of (items || []).filter((x) => x.due > Date.now() - DAY)) {
        lines.push('BEGIN:VEVENT', `UID:${it.id}@canvas-flow`, `DTSTAMP:${now}`, `DTSTART:${icsDate(it.due)}`, `DTEND:${icsDate(it.due)}`,
          `SUMMARY:${icsEsc([CF.shortCode(it.course || ''), it.title].filter(Boolean).join(' · '))}`,
          it.url ? `URL:${new URL(it.url, location.origin).href}` : null, 'END:VEVENT');
      }
      lines.push('END:VCALENDAR');
      return lines.filter(Boolean).join('\r\n');
    },
  };

  /* ---------- Formatting ---------- */

  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function countdown(ms) {
    if (ms < 0) {
      const late = -ms;
      if (late < HOUR) return 'Overdue';
      if (late < DAY) return `Overdue ${Math.floor(late / HOUR)} hr`;
      const d = Math.floor(late / DAY);
      return `Overdue ${d} day${d === 1 ? '' : 's'}`;
    }
    if (ms >= DAY) { const d = Math.floor(ms / DAY); return `Due in ${d} day${d === 1 ? '' : 's'}`; }
    const hrs = Math.floor(ms / HOUR);
    const mins = Math.floor((ms % HOUR) / 60e3);
    if (hrs === 0) return `Due in ${Math.max(1, mins)} min`;
    return `Due in ${hrs} hr${hrs === 1 ? '' : 's'}${mins ? ` ${mins} min` : ''}`;
  }

  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const wdFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const mdFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

  function when(d) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today) / DAY);
    const t = timeFmt.format(d);
    if (diff === 0) return `Today, ${t}`;
    if (diff === 1) return `Tomorrow, ${t}`;
    if (diff > 1 && diff < 7) return `${wdFmt.format(d)}, ${t}`;
    return `${mdFmt.format(d)}, ${t}`;
  }

  function visible() {
    if (!items) return [];
    const focus = CF.settings.focusCourse;
    return items.filter((it) => (!focus || it.courseId === focus) && (!dayFilter || dayKey(it.due) === dayFilter));
  }

  function groups(list) {
    const now = Date.now();
    const g = { soon: [], week: [], later: [] };
    for (const it of list) {
      const ms = it.due - now;
      if (ms < -14 * DAY) continue;
      if (ms < DAY) g.soon.push(it);
      else if (ms < 7 * DAY) g.week.push(it);
      else g.later.push(it);
    }
    return g;
  }

  /* ---------- Sidebar panel ---------- */

  // "Add your classes" strip under the dashboard filters. Shown until the
  // student adds a class or dismisses it.
  function renderStart() {
    const layout = document.querySelector('.ic-Dashboard-header__layout');
    // Don't stack two banners on the homepage when a deadline reminder is already showing.
    const hasAlert = !!document.getElementById('cf-alert')?.shadowRoot?.querySelector('.alert');
    const want = CF.page === 'dashboard' && layout && !classes.length && !CF.settings.classesTip && !hasAlert;
    if (!want) { document.getElementById('cf-get-started')?.remove(); return; }
    const { root, fresh } = CF.mountHost('cf-get-started', 'styles/widgets.css', (host) => (document.getElementById('cf-alert') || layout).after(host));
    if (!fresh && root.querySelector('.tip')) return;
    root.append(h('div', { class: 'tip', role: 'region', 'aria-label': 'Get started' },
      h('span', { class: 'tip__icon', 'aria-hidden': 'true' }, icon('calendar', 16)),
      h('p', { class: 'tip__text' }, h('strong', { text: 'Add your class times.' }), ' See today’s classes, rooms and professors in the top bar.'),
      h('button', { type: 'button', class: 'tip__btn', onclick: () => CF.openSettings?.('classes') }, 'Add classes'),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Dismiss', title: 'Dismiss', onclick: () => CF.save({ classesTip: true }) }, icon('close', 14))));
  }

  function renderPanel() {
    // Don't wipe the quick-add form while someone is typing in it.
    if (adding && document.getElementById('cf-deadlines')?.shadowRoot?.querySelector('.qa')?.matches(':focus-within')) return;
    renderStart();
    const side = document.getElementById('right-side');
    if (CF.page !== 'dashboard' || !side) {
      document.getElementById('cf-deadlines')?.remove();
      CF.setBodyClass('cf-deadlines-ready', false);
      return;
    }
    const { root, fresh } = CF.mountHost('cf-deadlines', 'styles/widgets.css', (host) => side.prepend(host));
    let panel = root.querySelector('.dl');
    if (fresh || !panel) {
      panel = h('section', { class: 'dl', 'aria-labelledby': 'cf-panel-title' });
      root.append(panel);
    }

    const box = (...kids) => h('div', { class: 'box' }, kids);

    // Panel title: what this column is, plus today's date.
    const heading = () => h('header', { class: 'panel-head' },
      h('div', { class: 'panel-head__row' },
        h('h2', { class: 'panel-head__title', id: 'cf-panel-title', text: 'Important details' }),
        CF.widgetsDialog ? h('button', { type: 'button', class: 'panel-head__add', 'data-widgets-btn': '', 'aria-haspopup': 'dialog',
          title: 'Add or remove widgets', onclick: () => CF.widgetsDialog.open() }, icon('plus', 14), h('span', { text: 'Widgets' })) : null),
      h('p', { class: 'panel-head__date', text: new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) }));

    // Collapsible box: the header always shows a status, so a closed box
    // still says whether something needs attention.
    const PO = { upnext: true, calendar: false, ...(CF.settings.panelOpen || {}) };
    const fold = (key, title, badge, tone, body, extra) => {
      const isOpen = PO[key];
      const bodyId = `cf-box-${key}`;
      return h('section', { class: `box fold${isOpen ? ' is-open' : ''}` },
        h('div', { class: 'fold__bar' },
          h('button', { type: 'button', class: 'fold__head', 'aria-expanded': String(isOpen), 'aria-controls': bodyId,
            id: key === 'upnext' ? 'cf-dl-title' : null,
            onclick: () => CF.save({ panelOpen: { ...PO, [key]: !isOpen } }) },
            h('h2', { class: 'dl__title', text: title }),
            badge ? h('span', { class: `badge badge--${tone}`, text: badge }) : null,
            h('span', { class: 'fold__chev', 'aria-hidden': 'true' }, icon('down', 15))),
          extra || null),
        isOpen ? h('div', { class: 'fold__body', id: bodyId }, body) : null);
    };

    if (failed && !items) {
      panel.replaceChildren(heading(), fold('upnext', 'Up next', '', 'muted', h('p', { class: 'dl__msg', text: "Couldn't load deadlines. Canvas's own To Do list is shown below." })));
      CF.setBodyClass('cf-deadlines-ready', false);
      return;
    }
    if (!items) {
      panel.replaceChildren(heading(), fold('upnext', 'Up next', '', 'muted', h('div', { class: 'dl__skel' }, h('span'), h('span'), h('span'))));
      return;
    }

    const g = groups(visible());
    const filterNote = dayFilter || CF.settings.focusCourse
      ? h('div', { class: 'dl__filter' },
        h('span', { text: [dayFilter && mdFmt.format(new Date(`${dayFilter}T12:00`)), CF.settings.focusCourse && `Focus: ${CF.displayName?.(CF.settings.focusCourse, null) || shortCourse(items.find((it) => it.courseId === CF.settings.focusCourse)?.course || '') || 'one course'}`].filter(Boolean).join(' · ') }),
        dayFilter ? h('button', { type: 'button', class: 'link', onclick: () => { dayFilter = null; renderAll(); } }, 'Show all days') : null,
        CF.settings.focusCourse ? h('button', { type: 'button', class: 'link', onclick: () => { CF.save({ focusCourse: '' }); } }, 'Show all courses') : null)
      : null;

    const section = (key, label, list, tone) => {
      const id = `cf-dl-${key}`;
      const expanded = open[key];
      return h('div', { class: `acc acc--${key}` },
        h('button', { type: 'button', class: 'acc__head', 'aria-expanded': String(expanded), 'aria-controls': id,
          onclick: () => { open[key] = !open[key]; renderPanel(); } },
          h('span', { class: 'acc__chev' }, icon('chevron', 14)),
          h('span', { class: 'acc__label', text: label }),
          h('span', { class: `count count--${list.length ? tone : 'muted'}`, text: String(list.length) })),
        h('ul', { class: 'acc__list', id, hidden: !expanded },
          list.length
            ? list.map((it) => item(it, key))
            : h('li', { class: 'acc__empty', text: key === 'soon' ? 'Nothing due in the next 24 hours.' : 'Nothing here.' })));
    };

    // Status shown even when closed: red if anything is due within 24 hours
    // (or overdue), amber for this week, otherwise "All clear".
    const upBadge = g.soon.length ? `${g.soon.length} due in 24h` : g.week.length ? `${g.week.length} this week` : 'All clear';
    const upTone = g.soon.length ? 'red' : g.week.length ? 'amber' : 'green';
    const weekAhead = (items || []).filter((it) => it.due - Date.now() < 7 * DAY && it.due > Date.now()).length;
    const shown = CF.settings.panelWidgets || {};
    panel.replaceChildren(heading(), ...[
      shown.upnext !== false && fold('upnext', 'Up next', upBadge, upTone, [filterNote,
        section('soon', 'Due in 24 hours', g.soon, 'red'),
        section('week', 'This week', g.week, 'amber'),
        section('later', 'Later', g.later, 'slate'),
        addRow()].filter(Boolean)),
      shown.calendar !== false && fold('calendar', 'Calendar', weekAhead ? `${weekAhead} in the next 7 days` : '', 'muted', miniCalendar()),
    ].filter(Boolean));
    // Canvas's own Recent Feedback stays where Canvas puts it (restyled in
    // dashboard.css, never copied or hidden).
    CF.setBodyClass('cf-feedback-ready', false);
    CF.setBodyClass('cf-deadlines-ready', true);
  }

  // "+ Add a date" at the foot of Up next. Opens a small form in place;
  // syllabus paste and the full list live in Preferences → Schedule.
  let adding = false;
  function addRow() {
    if (!adding) {
      return h('button', { type: 'button', class: 'addrow', id: 'cf-btn-add-schedule', onclick: () => { adding = true; renderPanel(); document.getElementById('cf-deadlines')?.shadowRoot?.querySelector('.qa input')?.focus(); } },
        icon('plus', 14), h('span', { text: 'Add a date' }));
    }
    const done = () => { adding = false; renderPanel(); };
    const title = h('input', { class: 'qa__in', type: 'text', maxlength: '120', placeholder: 'What’s due?', 'aria-label': 'What is due', required: true });
    const date = h('input', { class: 'qa__in', type: 'date', 'aria-label': 'Due date', required: true, value: new Date(Date.now() + DAY).toLocaleDateString('en-CA') });
    const time = h('input', { class: 'qa__in', type: 'time', 'aria-label': 'Due time', value: '23:59' });
    const course = h('select', { class: 'qa__in', 'aria-label': 'Course' },
      h('option', { value: '', text: 'No course' }),
      (CF.data?.favIds || []).map((id) => CF.courseById?.(id)).filter(Boolean)
        .map((c) => h('option', { value: c.id, text: CF.displayName?.(c.id, null) || CF.shortCode?.(c.code || c.name) || c.name })));
    return h('form', { class: 'qa', onsubmit: (e) => {
      e.preventDefault();
      if (!title.value.trim() || !date.value) return;
      CF.schedule.add([{ title: title.value.trim(), due: new Date(`${date.value}T${time.value || '23:59'}`), courseId: course.value }]);
      done();
    }, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(); } } },
    title, h('div', { class: 'qa__row' }, date, time), course,
    h('div', { class: 'qa__row qa__btns' },
      h('button', { type: 'button', class: 'link', onclick: () => { done(); CF.openSettings?.('schedule'); } }, 'Paste from a syllabus'),
      h('button', { type: 'button', class: 'qa__btn', onclick: done }, 'Cancel'),
      h('button', { type: 'submit', class: 'qa__btn qa__btn--primary' }, 'Add')));
  }

  function item(it, key) {
    const ms = it.due - Date.now();
    const course = CF.displayName?.(it.courseId, null) || shortCourse(it.course);
    return h('li', { class: `it${it.custom ? ' it--mine' : ''}` },
      h(it.custom ? 'div' : 'a', { class: 'it__link', href: it.custom ? null : it.url, title: it.custom ? 'Added by you' : null },
        h('span', { class: 'it__title', text: it.title }),
        h('span', { class: 'it__meta' },
          course ? h('span', { class: 'chip-course', text: course }) : null,
          it.custom ? h('span', { class: 'chip-course chip-course--mine', text: 'Mine' }) : null,
          key === 'soon'
            ? h('span', { class: 'pill pill--red', text: countdown(ms) })
            : key === 'week'
              ? h('span', { class: `pill pill--slate${ms < 2 * DAY ? ' is-amber' : ''}`, text: when(it.due) })
              : h('span', { class: 'it__when', text: when(it.due) }))));
  }

  // "INLS690.267.FA26" → "INLS 690"; long names → first 18 characters.
  function shortCourse(name) {
    const m = name.match(/^([A-Z]{2,5})\s?(\d{2,4})/);
    if (m) return `${m[1]} ${m[2]}`;
    return name.length > 18 ? `${name.slice(0, 17)}…` : name;
  }

  /* ---------- Mini month calendar (inspector) ---------- */

  // Due items per day, as urgency tones: red = due within 24h or overdue, amber otherwise.
  function tonesByDay() {
    const byDay = new Map();
    for (const it of items || []) {
      if (CF.settings.focusCourse && it.courseId !== CF.settings.focusCourse) continue;
      const k = dayKey(it.due);
      const list = byDay.get(k) || [];
      list.push(it.due - Date.now() < DAY ? 'red' : 'amber');
      byDay.set(k, list);
    }
    return byDay;
  }

  function pickDay(d) {
    const k = dayKey(d);
    dayFilter = dayFilter === k ? null : k;
    open.soon = open.week = open.later = true;
    renderAll();
  }

  function miniCalendar() {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const lead = (first.getDay() + 6) % 7; // Monday-first
    const start = new Date(first); start.setDate(1 - lead);
    const byDay = tonesByDay();
    const todayK = dayKey(now);
    const monthName = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(first);
    const wd = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(2024, 0, 1 + i); // a Monday
      return h('span', { class: 'cal__wd', 'aria-hidden': 'true', text: new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(d) });
    });
    const weeks = Math.ceil((lead + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7);
    const cells = Array.from({ length: weeks * 7 }, (_, i) => {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const k = dayKey(d);
      const tones = byDay.get(k) || [];
      const out = d.getMonth() !== first.getMonth();
      const label = `${new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(d)}${tones.length ? `, ${tones.length} due` : ''}`;
      return h('button', { type: 'button', class: `cal__day${out ? ' is-out' : ''}${k === todayK ? ' is-today' : ''}`,
        'aria-pressed': String(dayFilter === k), 'aria-label': label, onclick: () => pickDay(d) },
        h('span', { class: 'cal__n', text: String(d.getDate()) }),
        h('span', { class: 'cal__dots', 'aria-hidden': 'true' }, tones.slice(0, 3).map((t) => h('span', { class: `dotm dotm--${t}` }))));
    });
    const step = (dir) => h('button', { type: 'button', class: `cal__step cal__step--${dir < 0 ? 'prev' : 'next'}`,
      'aria-label': dir < 0 ? 'Previous month' : 'Next month', disabled: dir < 0 && monthOffset <= 0,
      onclick: () => { monthOffset = Math.max(0, monthOffset + dir); renderPanel(); } }, icon('chevron', 14));
    return h('div', { class: 'cal', role: 'group', 'aria-label': monthName },
      h('div', { class: 'cal__head' }, step(-1), h('span', { class: 'cal__month', text: monthName }), step(1)),
      h('div', { class: 'cal__grid' }, wd, cells));
  }

  /* ---------- Wiring ---------- */

  function renderAll() {
    if (!CF.active) return;
    document.getElementById('cf-week')?.remove(); // left over from 3.x
    renderPanel();
    CF.renderCards?.();
  }

  async function refresh(force) {
    if (!CF.active || CF.page !== 'dashboard') {
      renderAll();
      // The reminder banner shows on every page, so it needs the list here too.
      if (CF.active && CF.settings.deadlineBanner !== false) { await load(force); CF.renderAlerts?.(); }
      return;
    }
    renderAll();
    await load(force);
    renderAll();
    CF.renderAlerts?.();
    if (items) {
      const dueSoon = items.filter((it) => it.due - Date.now() < DAY).length;
      try { chrome.runtime.sendMessage({ type: 'badge', count: dueSoon }).catch(() => {}); } catch {}
    }
  }

  CF.on('apply', () => refresh(false));
  CF.on('route', () => refresh(false));
  CF.on('teardown', () => { dayFilter = null; monthOffset = 0; });

  Promise.all([loadEvents(), loadClasses()]).then(() => { if (CF.active) renderAll(); });
  // Keep "Now" / "in 20 min" current.
  // Each minute: "Now" / "in 20 min" in the left menu's Today list.
  setInterval(() => { if (CF.alive() && CF.active && classes.length) (CF.renderRail?.(), CF.renderTopBar?.()); }, 60e3);
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch.cfClasses && CF.alive()) {
      classes = Array.isArray(ch.cfClasses.newValue) ? ch.cfClasses.newValue : [];
      if (CF.active) { renderAll(); (CF.renderRail?.(), CF.renderTopBar?.()); }
    }
    if (area !== 'local' || !ch.cfEvents || !CF.alive()) return;
    events = Array.isArray(ch.cfEvents.newValue) ? ch.cfEvents.newValue : [];
    merge();
    if (CF.active) { renderAll(); CF.renderAlerts?.(); }
  });

  // Canvas renders the dashboard pieces late (React); place our parts when they appear.
  CF.whenBody(() => {
    let q = 0;
    new MutationObserver(() => {
      if (q || !CF.active || CF.page !== 'dashboard') return;
      q = requestAnimationFrame(() => {
        q = 0;
        if (!document.getElementById('cf-deadlines')) renderAll();
      });
    }).observe(document.body, { childList: true, subtree: true });
  });

  // Keep countdowns honest.
  // Re-fetch on the chosen sync interval (Settings → Schedule & syllabi).
  setInterval(() => {
    if (!CF.active || CF.page !== 'dashboard' || !items) return;
    if (Date.now() - loadedAt > (CF.settings.syncEvery || 30) * 60e3) refresh(true);
    else { renderPanel(); CF.renderCards?.(); }
  }, 60e3);

  CF.deadlines = { get items() { return items; }, countdown, when };
})();
