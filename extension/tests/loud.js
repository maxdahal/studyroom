// Renders every ambient sound offline and prints its loudness (RMS) and peak.
const { chromium } = require('playwright');
const fs = require('fs');
const SRC = fs.readFileSync((process.env.CF_EXT || require('path').resolve(__dirname, '..')) + '/offscreen/audio.js', 'utf8');
(async () => {
  const b = await chromium.launch({ channel: 'chromium' });
  const p = await b.newPage();
  await p.setContent('<html></html>');
  const out = await p.evaluate(async (src) => {
    const Engine = new Function(src.replace("'use strict';", '') + '; return AmbientAudioEngine;')();
    const res = {};
    for (const kind of ['rain', 'storm', 'ocean', 'stream', 'forest', 'fire', 'cafe', 'lofi', 'night', 'fan', 'white', 'pink', 'brown']) {
      const sr = 22050, ctx = new OfflineAudioContext(1, sr * 8, sr);
      const e = new Engine(); e.init(ctx); e.play(kind, 1);
      const buf = await ctx.startRendering();
      const d = buf.getChannelData(0).subarray(sr * 2);
      let sq = 0, pk = 0, bad = 0;
      for (const v of d) { if (!Number.isFinite(v)) bad++; sq += v * v; pk = Math.max(pk, Math.abs(v)); }
      e.stopSources();
      res[kind] = { rms: +(Math.sqrt(sq / d.length) * e.trim).toFixed(3), peak: +(pk * e.trim).toFixed(2), bad };
    }
    return res;
  }, SRC);
  console.table(out);
  await b.close();
})();
