const { chromium } = require('playwright');
const EXT = (process.env.CF_EXT || require('path').resolve(__dirname, '..'));
(async () => {
  require('fs').rmSync(__dirname + '/prof3', { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(__dirname + '/prof3', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--autoplay-policy=no-user-gesture-required'] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2];
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`chrome-extension://${id}/offscreen/audio.html`);
  for (const k of ['rain','storm','ocean','stream','forest','fire','cafe','lofi','night','fan','white','pink','brown']) {
    await p.evaluate((k) => { engine.play(k, 0.35); }, k).catch((e) => errs.push(k + ': ' + e.message));
    await p.waitForTimeout(1200);
    await p.evaluate(() => engine.setVolume(0.5)).catch((e) => errs.push('vol: ' + e.message));
  }
  await p.evaluate(() => {
    // Rapid switch + pause/play race must never leave fading/previous nodes alive.
    engine.play('rain', 0.35);
    engine.pause();
    engine.play('storm', 0.35);
    engine.play('cafe', 0.35);
    engine.play('lofi', 0.35);
    if (engine.kind !== 'lofi' || engine.fading.length !== 0 || !engine.isPlaying) {
      throw new Error(`audio switch leak: kind=${engine.kind} fading=${engine.fading.length}`);
    }
    engine.pause();
    engine.chime();
  }).catch((e) => errs.push('switch: ' + e.message));
  await p.waitForTimeout(1500);
  console.log(errs.join('\n') || 'no audio errors');
  await ctx.close();
})();
