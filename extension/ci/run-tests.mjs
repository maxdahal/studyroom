// StudyRoom CI, stage 2: browser tests. Each test loads the extension into
// Chromium on a mock Canvas page and prints what it saw; this runner checks
// the output against what should happen. Any miss, crash or page error fails.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS = join(fileURLToPath(import.meta.url), '..', '..', 'tests');
const ok0 = /errors 0 \[\]/;
const SUITE = [
  ['bg.js', 'unified accent (Modern + Solid), About/Legal dialog, crunch chip, Focus pop-up, sound, play/pause', [ok0, /pop open true/, /menu items 14/, /picked ocean Sound: Ocean waves, ready/, /after play true \/ Playing/, /after pause false \/ Ready/, /no sound Sound: none/, /closed by tools button false/, /crunch after\s+false/, /accent unified true\|true\|true\|/, /brand icon 128/, /about dialog true\|true\|true\|true\|true/]],
  ['banner.js', 'deadline banner, horizontal top bar & full-width course shell', [ok0, /course shell true\|true\|true\|true/]],
  ['flow.js', 'sticky columns, pin, snackbar undo', [ok0, /endVisible: true/, /text: 'Undone\.'/, /snack centred true/]],
  ['drawer.js', 'settings window (dark)', [ok0], ['dark']],
  ['drawer.js', 'settings window (light)', [ok0], ['light']],
  ['crumbtools.js', 'Immersive Reader in the top bar, today\u2019s classes centred', [ok0, /tools true true true/, /today true INLS 778/, /title bar true true true/, /off restores true/]],
  ['coursenav.js', 'course menu active item follows the accent (light, dark, Modern, Solid)', [/course nav accent true\|true\|true\|true/]],
  ['notice.js', 'Canvas notices push our frame down; school alert banner has no white bands or gap', [ok0, /notice untouched true/, /with notice \{"top":\[0,4\d,/, /cleared \{"top":\[0,0,/, /alert banner block\|light\|0\|48px/, /hidden helper iframe none/]],
  ['folds.js', 'To Do / Recent Feedback fold', [ok0, /start \[\["Sidebar__TodoListContainer","true","To Do, 2 items shown, there may be more/, /folded \[\["Sidebar__TodoListContainer","false"[^\]]*,false,"2\+"\],\["events_list","false"[^\]]*,false,"1\+"\]/, /after reload \["false","false"\]/]],
  ['focus.js', 'Focus media player: Audio hero, disabled off-slider, zero-shift Warm light, floating mini player', [ok0, /header true\|true\|true\|true/, /slider locked true\|false/, /picked, ready Play Rain\|false\|Ready/, /audio playing Pause Rain\|true\|Playing\|pauseBtns=1/, /sound only \["Let’s study","[^"]*is-sound[^"]*","Rain",".*Rain playing/, /warm shift 0,0\|enabled=true/, /mini true\|true\|true\|true\|Rain\|Playing\|true\|true/, /offscreen playing \{"ok":true,"playing":true,"kind":"rain"/, /expanded true/, /closed dialog true\|true\|true\|true\|true/, /closed mini true\|true\|true\|true\|true/, /closed tab ends session true\|true\|true\|true\|true/, /quit resets session true\|true\|true\|true\|true/]],
  ['hug.js', 'dashboard middle card fills the window', [/dark .* gap to bottom 0/, /light .* gap to bottom 0/]],
  ['widgets.js', 'Widgets dialog adds/removes Canvas widgets and Flow panel boxes', [ok0, /bar \["Widgets"\] class true/, /widget card 16px solid/, /banner You’re on Canvas’s new dashboard \| Back to StudyRoom,Not now/, /back pressed 1/, /dialog \[ true, 2, 'truetruetruetruefalsefalsefalsefalse' \]/, /status 2 to add · 1 to remove/, /canvas after save \[\[\["course_work_combined","course_grades","inbox"\],\["announcements","todo_list"\]\],1,false\]/, /reopened shows saved truetruetruefalsetruefalsefalsetrue/, /panelWidgets \{"calendar":false,"upnext":true\}/, /course banner Your dashboard is set to Canvas’s new design/, /went back \["\/",1\]/]],
  ['alerts.js', 'Deadline banner: 3-day window, red <24h, amber 1–3 days, four choices, dismiss', [ok0, /first alert alert--late\|Due in 4 hrs 59 min\|Lab report\|1 of 2/, /buttons Already done,Remind me later,Don’t remind me again\|Dismiss this reminder for now/, /second alert alert--soon\|Due in 2 days\|Essay draft\|2 of 2/, /after dismiss alert alert--late\|[^|]*\|Lab report\|$/m, /after reload alert alert--late\|[^|]*\|Lab report\|$/m]],
  ['shuffle.js', 'One Settings window: Customize opens Appearance (themes + picture covers + local photo uploads + multi-select stickers) & shuffle covers', [/one window true\|Appearance\|40\|true/, /import links false \["preset:gradient"\]/, /menu 1/, /shuffled true true/, /again differs true/, /auto true true/, /not twice true/, /customize true\|8\|[1-9]\d*\|Off:false,Hourly:false,Daily:true,Weekly:false/, /uploads true\|2\|true\|true\|true/, /uploads cleanup true\|true\|true/, /stickers 13\|bows,stars,cafe\|3\|none/, /errors 0/]],
  ['hover.js', 'horizontal nav overflow, toolbar search, Your today dropdown & dialog, Gallery, Split & full-width List layouts', [ok0, /hnav overflow 6\|true\|4/, /nav centred true/, /gutter 130\|0\|-?[0-4] \/ 130\|0\|-?[0-4] \/ 200\|0\|-?[0-4]/, /your today true\|true/, /header gaps 32\|0/, /today closed true/, /today dialog true\|true/, /dup subtitle true\|true\|true/, /search filtered 1/, /split layout true/, /list layout true\|true/]],
  ['header.js', 'Canvas header buttons tucked away, reachable from Display → Canvas; streamlined 3-button toolbar', [ok0, /header true\|hidden\|true\|visible\|true/, /toolbar true\|true\|3/, /canvas group 2\|.*menuitem:Dashboard options/, /pressed 1/]],
  ['tour.js', 'Centered non-skippable welcome dialog (Next -> Next -> Start tour), 6-step spotlight tour, outside-click guard, and replay', [ok0, /beats true\|No account needed\|Next\|true\|No data is ever collected\|Next\|true/, /prompt true\|Welcome to StudyRoom\|true\|true\|true\|Start tour\|Turn it off anytime/, /welcome stays true/, /step1 true\|Step 1 of 6\|settings\|true\|true\|true\|true/, /outside click stays true\|settings/, /visited settings,customize,display,study,widgets,about/, /finished 6\|true\|true/, /no re-prompt true/, /replay true\|true/]],
  ['lamp.js', 'Warm light: zero-shift toggle, click-through amber layer, no extra banner, scrim', [ok0, /no lamp row true/, /panel true,false shift 0/, /quiet true/, /"pe":"none","blend":"multiply","hitIsLight":false,"noBanner":true/, /row label Let’s study/, /study active true\|sound,light is-on/, /theme pick Switch to (dark|light) mode/, /theme after true/, /scrim rgba\(8, 6, 4, 0\.6\)\|true/, /scrim minimizes true\|true/]],
  ['presets.js', 'warm themes, reading text size/spacing, storage.sync, OFF teardown', [ok0, /themes 8/, /cozy \[ true, true \]/, /paper \[ true, true, false \]/, /sage \[ true, true, false \]/, /reading \[ true, true, '17\.5px', '1\.85' \]/, /sync sage large relaxed/, /off 0/]],
  ['offs.js', 'every ambient sound plays', [/no audio errors/]],
  ['loud.js', 'sound loudness and clipping', [/rain/], [], (out) => {
    const rows = [...out.matchAll(/│\s*(\w+)\s*│\s*([\d.]+)\s*│\s*([\d.]+)\s*│\s*(\d+)\s*│/g)];
    if (rows.length < 13) return 'expected 13 sounds';
    const bad = rows.filter(([, , rms, peak, b]) => +b > 0 || +peak > 1 || +rms < 0.08 || +rms > 0.25).map(([, k, rms, peak]) => `${k} (rms ${rms}, peak ${peak})`);
    return bad.length ? `too loud, clipping or too quiet: ${bad.join(', ')}` : '';
  }],
];

const run = (file, args) => new Promise((res) => {
  const p = spawn(process.execPath, [join(TESTS, file), ...args], { cwd: TESTS, env: process.env });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  const t = setTimeout(() => { p.kill('SIGKILL'); out += '\n[timed out after 180s]'; }, 180e3);
  p.on('close', (code) => { clearTimeout(t); res({ code, out }); });
});

mkdirSync(join(TESTS, 'shots'), { recursive: true });
let failed = 0;
const t0 = Date.now();
for (const [file, name, expect, args = [], extra] of SUITE) {
  const s = Date.now();
  const { code, out } = await run(file, args);
  const misses = expect.filter((re) => !re.test(out)).map((re) => `expected ${re}`);
  if (code !== 0) misses.unshift(`exited with code ${code}`);
  const more = extra?.(out); if (more) misses.push(more);
  const secs = ((Date.now() - s) / 1000).toFixed(1);
  if (misses.length) {
    failed++;
    console.log(`✗ ${name} (${file}${args.length ? ' ' + args.join(' ') : ''}, ${secs}s)\n    ${misses.join('\n    ')}\n    --- output ---\n${out.split('\n').slice(-25).map((l) => '    ' + l).join('\n')}`);
  } else console.log(`✓ ${name} (${secs}s)`);
}
for (const d of readdirSync(TESTS)) if (d.startsWith('prof')) rmSync(join(TESTS, d), { recursive: true, force: true });
console.log(`\n${SUITE.length - failed}/${SUITE.length} browser tests passed in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
process.exit(failed ? 1 : 0);
