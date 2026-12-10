// StudyRoom: original cover art and stickers, drawn as SVG (no downloads).
//
// Three illustrated packs, all original drawings:
//   Sweet & pastel   bows, hearts, stars and cherries on soft pinks and lilacs
//   Flower garden    daisies, tulips and blossom petals
//   Painted meadow   soft painted landscapes: hills, big clouds, little houses
// plus stickers (bow, heart, flower, star, cloud, leaf) that sit on the
// corner of each course cover.
//
// Nothing here copies a character, logo or artwork from any brand or studio.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.art) return;

  const svgUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29')}")`;

  /* ---------- Motifs (24×24, drawn around the centre) ---------- */
  const M = {
    bow: (c, d) => `<path d="M12 12C8.5 7.5 3 8 3 12s5.5 4.5 9 0zM12 12c3.5-4.5 9-4 9 0s-5.5 4.5-9 0z" fill="${c}"/><path d="M11 13l-2.6 6.4 3.1-1.3M13 13l2.6 6.4-3.1-1.3" fill="${c}"/><circle cx="12" cy="12" r="2.3" fill="${d}"/>`,
    heart: (c) => `<path d="M12 20.3s-7.6-4.7-7.6-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.6 2.5c0 5.5-7.6 10.2-7.6 10.2z" fill="${c}"/>`,
    star: (c) => `<path d="M12 3.2l2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.2 6.8 19.1 8 13.3 3.6 9.3l5.9-.7z" fill="${c}" stroke="${c}" stroke-width="1.2" stroke-linejoin="round"/>`,
    cherry: (c, d) => `<path d="M12 4c-1 4-3.5 7-5 9M12 4c.5 4 2.5 7 5 8.5" stroke="${d}" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M12 4c2-1.5 4.5-1.2 5.5.2-2 .8-3.8.6-5.5-.2z" fill="${d}"/><circle cx="7" cy="15.5" r="3.6" fill="${c}"/><circle cx="17" cy="15" r="3.6" fill="${c}"/><circle cx="5.8" cy="14.3" r=".9" fill="#fff" opacity=".7"/><circle cx="15.8" cy="13.8" r=".9" fill="#fff" opacity=".7"/>`,
    daisy: (c, d) => `${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<ellipse cx="12" cy="6.6" rx="2.3" ry="4" fill="${c}" transform="rotate(${a} 12 12)"/>`).join('')}<circle cx="12" cy="12" r="3" fill="${d}"/>`,
    tulip: (c, d) => `<path d="M12 21v-8" stroke="${d}" stroke-width="1.6" stroke-linecap="round"/><path d="M12 17c-2.5-.5-4-2-4.5-4 2 .2 3.8 1.5 4.5 4z" fill="${d}"/><path d="M7 6.5c1.6 1 3.2 1 5-1.5 1.8 2.5 3.4 2.5 5 1.5.4 4.2-1.6 7-5 7s-5.4-2.8-5-7z" fill="${c}"/>`,
    blossom: (c, d) => `${[0, 72, 144, 216, 288].map((a) => `<path d="M12 12c-2.6-2-3-5.6-1.2-7.4.5.7 1 .9 1.2.9s.7-.2 1.2-.9C15 6.4 14.6 10 12 12z" fill="${c}" transform="rotate(${a} 12 12)"/>`).join('')}<circle cx="12" cy="12" r="1.6" fill="${d}"/>`,
    cloud: (c) => `<path d="M7 18.5h10.2a4 4 0 0 0 .5-8 5.6 5.6 0 0 0-10.8 1.4A3.4 3.4 0 0 0 7 18.5z" fill="${c}"/>`,
    leaf: (c, d) => `<path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14z" fill="${c}"/><path d="M5 19L15 9" stroke="${d}" stroke-width="1.2" stroke-linecap="round"/>`,
    dot: (c) => `<circle cx="12" cy="12" r="2.2" fill="${c}"/>`,
    sparkle: (c, d) => `<path d="M12 2.5L14.3 9.7L21.5 12L14.3 14.3L12 21.5L9.7 14.3L2.5 12L9.7 9.7Z" fill="${c}"/><circle cx="18.5" cy="5.5" r="1.4" fill="${d}"/>`,
    butterfly: (c, d) => `<path d="M11.6 12C9 7 4 5.5 3.6 9.2c-.3 2.5 2.4 3.8 5.4 3.3-2.6 1-4.3 3-3.2 5.2 1.2 2.3 4.6 1 5.8-3.4z" fill="${c}"/><path d="M12.4 12C15 7 20 5.5 20.4 9.2c.3 2.5-2.4 3.8-5.4 3.3 2.6 1 4.3 3 3.2 5.2-1.2 2.3-4.6 1-5.8-3.4z" fill="${c}"/><rect x="11.2" y="7" width="1.6" height="10" rx=".8" fill="${d}"/>`,
    moon: (c, d) => `<path d="M16.8 15.2A6.8 6.8 0 0 1 8.8 7.2a6.8 6.8 0 0 1 .9-3.4A7.6 7.6 0 1 0 20.2 14.3a6.8 6.8 0 0 1-3.4.9z" fill="${c}"/><circle cx="17.2" cy="6.4" r="1.3" fill="${d}"/>`,
    sun: (c, d) => `${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="11.2" y="2.6" width="1.6" height="3.2" rx=".8" fill="${d}" transform="rotate(${a} 12 12)"/>`).join('')}<circle cx="12" cy="12" r="4.8" fill="${c}"/>`,
    berry: (c, d) => `<path d="M12 20.5c-4.2 0-6.5-4.3-6.5-8.2 0-3 2.5-4.8 6.5-4.8s6.5 1.8 6.5 4.8c0 3.9-2.3 8.2-6.5 8.2z" fill="${c}"/><path d="M8.5 7.6L12 5.2l3.5 2.4-2 .9L12 7.2l-1.5 1.3z" fill="${d}"/><circle cx="9.6" cy="12.4" r=".7" fill="#fff" opacity=".8"/><circle cx="14.4" cy="12.4" r=".7" fill="#fff" opacity=".8"/><circle cx="12" cy="15.5" r=".7" fill="#fff" opacity=".8"/>`,
    mug: (c, d) => `<path d="M5 9.5h10.5v5a4.5 4.5 0 0 1-4.5 4.5H9.5A4.5 4.5 0 0 1 5 14.5z" fill="${c}"/><path d="M15.5 11h1.6a2.1 2.1 0 0 1 0 4.2h-1.6" fill="none" stroke="${c}" stroke-width="1.8"/><path d="M8.6 6.8c0-1 .8-1.4.8-2.3M11.8 6.8c0-1 .8-1.4.8-2.3" fill="none" stroke="${d}" stroke-width="1.4" stroke-linecap="round"/>`,
    book: (c, d) => `<path d="M4.5 6.5A2 2 0 0 1 6.5 5H12v14H6.5a2 2 0 0 0-2 1.5z" fill="${c}"/><path d="M19.5 6.5A2 2 0 0 0 17.5 5H12v14h5.5a2 2 0 0 1 2 1.5z" fill="${d}"/>`,
    paw: (c) => `<ellipse cx="12" cy="15.4" rx="4.4" ry="3.5" fill="${c}"/><circle cx="7" cy="10.4" r="1.8" fill="${c}"/><circle cx="10.3" cy="8.2" r="1.8" fill="${c}"/><circle cx="13.7" cy="8.2" r="1.8" fill="${c}"/><circle cx="17" cy="10.4" r="1.8" fill="${c}"/>`,
    note: (c, d) => `<path d="M10 16.8V6.8l9-2v10" fill="none" stroke="${d}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7.6" cy="17" r="2.6" fill="${c}"/><circle cx="16.6" cy="15" r="2.6" fill="${c}"/>`,
  };
  const place = (name, x, y, size, rot, c, d) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${size / 24}) translate(-12 -12)">${M[name](c, d)}</g>`;

  // A repeating tile of scattered motifs on a soft background.
  function pattern(bg, items, tile = 132) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" viewBox="0 0 132 132">${items.map((it) => place(...it)).join('')}</svg>`;
    return `${svgUrl(svg)} 0 0 / ${tile}px ${tile}px repeat, ${bg}`;
  }

  /* ---------- Painted landscapes (400×225, scaled to cover) ---------- */
  const cloud = (x, y, s, o = 0.95) => `<g fill="#fff" opacity="${o}" transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="0" r="18"/><circle cx="22" cy="-8" r="24"/><circle cx="48" cy="0" r="18"/><circle cx="24" cy="8" r="18"/><rect x="-4" y="0" width="56" height="18" rx="9"/></g>`;
  const house = (x, y, wall, roof) => `<g transform="translate(${x} ${y})"><rect x="-9" y="-10" width="18" height="12" fill="${wall}"/><path d="M-12 -9L0 -19 12 -9z" fill="${roof}"/><rect x="-2" y="-5" width="4" height="7" fill="${roof}" opacity=".7"/></g>`;
  const tree = (x, y, s, c, t = '#6b4f3a') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-1.5" y="0" width="3" height="10" fill="${t}"/><circle cx="0" cy="-6" r="9" fill="${c}"/><circle cx="-5" cy="-2" r="6" fill="${c}"/><circle cx="5" cy="-2" r="6" fill="${c}"/></g>`;
  const pine = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -28L10 -8H5L13 6H-13L-5 -8H-10z" fill="${c}"/>`;
  const sky = (id, stops) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient></defs><rect width="400" height="225" fill="url(#${id})"/>`;
  const scene = (body) => `center / cover no-repeat ${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice">${body}</svg>`)}`;

  const SCENES = {
    meadow: scene(sky('s', [[0, '#8ec5ee'], [0.7, '#d8eefa'], [1, '#eef7fb']])
      + cloud(40, 50, 1.2) + cloud(250, 36, 1.6) + cloud(330, 90, 0.8, 0.85)
      + '<path d="M0 150C70 120 140 130 210 150S330 160 400 135V225H0z" fill="#9fcf7e"/>'
      + '<path d="M0 175C90 150 190 165 260 180S360 190 400 172V225H0z" fill="#7cb862"/>'
      + tree(300, 150, 1.4, '#5d9a4a') + tree(330, 158, 1, '#6aa957') + house(110, 152, '#fdf6e8', '#c8574a')
      + '<path d="M0 200C120 188 260 196 400 205V225H0z" fill="#69a552"/>'),
    sunset: scene(sky('s', [[0, '#f6b38f'], [0.5, '#f7d2b0'], [1, '#fbe6cf']])
      + '<circle cx="290" cy="120" r="34" fill="#fff3d6" opacity=".9"/>' + cloud(60, 60, 1, 0.6) + cloud(200, 40, 1.3, 0.5)
      + '<path d="M0 140C80 115 160 120 240 140S350 150 400 130V225H0z" fill="#c59bb3"/>'
      + '<path d="M0 170C100 150 200 160 280 175S370 182 400 168V225H0z" fill="#9b7a9e"/>'
      + '<path d="M0 195C120 182 260 190 400 198V225H0z" fill="#7a6488"/>' + house(90, 170, '#f4e1cf', '#7a4b5a')),
    forest: scene(sky('s', [[0, '#a9d8d0'], [1, '#e4f3ee']])
      + cloud(260, 40, 1.1, 0.8)
      + '<path d="M0 150C100 130 220 140 400 125V225H0z" fill="#7fb39b"/>'
      + [20, 60, 95, 140, 185, 230, 270, 315, 355, 390].map((x, i) => pine(x, 160 + (i % 3) * 6, 1.2 + (i % 2) * 0.3, i % 2 ? '#3f7a62' : '#4f8c70')).join('')
      + '<path d="M0 195C120 182 260 190 400 198V225H0z" fill="#3d6f59"/>'),
    seaside: scene(sky('s', [[0, '#9fd3f2'], [1, '#e6f5fb']])
      + cloud(30, 40, 1, 0.9) + cloud(280, 55, 1.3, 0.9)
      + '<rect y="140" width="400" height="85" fill="#5fb3d4"/><path d="M0 150h400" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="14 18"/>'
      + '<path d="M250 225C270 170 300 135 400 125V225z" fill="#9ac57c"/><path d="M270 225C290 185 320 160 400 152V225z" fill="#7bab5f"/>'
      + house(330, 140, '#fffaf0', '#4f86b8') + house(360, 134, '#fff2e0', '#d26b55')),
    night: scene(sky('s', [[0, '#1d2a52'], [1, '#41507f']])
      + '<circle cx="320" cy="55" r="20" fill="#fdf3c4"/><circle cx="312" cy="50" r="18" fill="#2a3763"/>'
      + [[40, 30], [90, 60], [150, 25], [200, 70], [250, 35], [370, 100], [120, 100], [60, 110]].map(([x, y]) => place('star', x, y, 7, 0, '#fdf3c4')).join('')
      + '<path d="M0 160C90 135 180 145 260 160S360 165 400 150V225H0z" fill="#2c3e5e"/>'
      + '<path d="M0 190C120 175 260 185 400 192V225H0z" fill="#22324f"/>' + house(150, 170, '#3c4d70', '#1b2540') + '<rect x="147" y="162" width="5" height="4" fill="#ffd878"/>'),
    spring: scene(sky('s', [[0, '#f9d9e4'], [1, '#fdf0f4']])
      + cloud(60, 45, 1, 0.9) + cloud(270, 30, 1.2, 0.9)
      + '<path d="M0 150C80 130 170 138 250 152S350 160 400 145V225H0z" fill="#b9dca0"/>'
      + tree(90, 150, 1.6, '#f6b6c9', '#8a6a5a') + tree(130, 158, 1.2, '#f9c9d6', '#8a6a5a') + tree(320, 148, 1.5, '#f6b6c9', '#8a6a5a')
      + '<path d="M0 190C120 175 260 185 400 192V225H0z" fill="#9fcd85"/>'
      + [[40, 200], [200, 195], [260, 205], [360, 200]].map(([x, y]) => place('blossom', x, y, 10, 20, '#fff', '#f2a0b8')).join('')),
  };

  const PATTERNS = {
    bows: pattern('linear-gradient(160deg, #ffe1ea 0%, #ffc9d9 100%)', [
      ['bow', 30, 30, 30, -12, '#ff8fb0', '#ff6f98'], ['heart', 96, 40, 16, 12, '#ffffff'], ['dot', 70, 80, 10, 0, '#ffffff'],
      ['bow', 100, 104, 24, 10, '#ffffff', '#ff8fb0'], ['heart', 28, 100, 14, -10, '#ff9fbd'], ['dot', 120, 10, 8, 0, '#ff9fbd']]),
    hearts: pattern('linear-gradient(160deg, #f3e3ff 0%, #e2ccff 100%)', [
      ['heart', 30, 32, 22, -10, '#c79bff'], ['heart', 98, 30, 14, 14, '#ffffff'], ['star', 66, 76, 14, 0, '#ffffff'],
      ['heart', 104, 102, 22, 8, '#ffb3d1'], ['heart', 28, 104, 12, -6, '#ffffff']]),
    stars: pattern('linear-gradient(160deg, #e0f0ff 0%, #ffe3ef 100%)', [
      ['star', 30, 30, 22, -8, '#ffd36e'], ['star', 96, 36, 14, 12, '#ffffff'], ['cloud', 70, 84, 30, 0, '#ffffff'],
      ['star', 108, 106, 18, 6, '#ffb3cf'], ['dot', 24, 108, 8, 0, '#ffd36e']]),
    cherries: pattern('linear-gradient(160deg, #fff4e8 0%, #ffe0e0 100%)', [
      ['cherry', 34, 34, 30, -6, '#ff6b7a', '#4f9a5a'], ['dot', 96, 26, 8, 0, '#ff9aa6'], ['heart', 70, 78, 14, 10, '#ffb8c0'],
      ['cherry', 102, 102, 26, 10, '#ff6b7a', '#4f9a5a'], ['dot', 24, 110, 8, 0, '#ffb8c0']]),
    daisies: pattern('linear-gradient(160deg, #eef7e6 0%, #d9efcb 100%)', [
      ['daisy', 32, 32, 30, 0, '#ffffff', '#ffc94a'], ['leaf', 96, 34, 16, 20, '#9fd18a', '#6fae5c'], ['daisy', 100, 100, 22, 15, '#ffffff', '#ffc94a'],
      ['leaf', 30, 104, 14, -30, '#9fd18a', '#6fae5c'], ['dot', 66, 70, 7, 0, '#ffffff']]),
    tulips: pattern('linear-gradient(160deg, #fff1f4 0%, #ffe2ea 100%)', [
      ['tulip', 30, 34, 30, -6, '#ff7d9c', '#6fae5c'], ['tulip', 100, 40, 24, 8, '#ffb347', '#6fae5c'], ['tulip', 66, 104, 28, 0, '#c98bff', '#6fae5c'],
      ['dot', 116, 100, 7, 0, '#ffb3c6'], ['dot', 18, 96, 6, 0, '#ffd08a']]),
    petals: pattern('linear-gradient(160deg, #fdeef3 0%, #f6d7e3 100%)', [
      ['blossom', 32, 30, 28, 10, '#ffffff', '#f08fb0'], ['blossom', 100, 50, 18, -20, '#ffc2d6', '#f08fb0'],
      ['blossom', 60, 104, 22, 30, '#ffffff', '#f08fb0'], ['dot', 112, 112, 6, 0, '#ffffff'], ['dot', 16, 80, 5, 0, '#ffc2d6']]),
    wildflowers: pattern('linear-gradient(160deg, #fff8e6 0%, #f1ecd2 100%)', [
      ['daisy', 30, 30, 22, 0, '#ffd1dc', '#ff9f43'], ['tulip', 98, 36, 22, 10, '#7fa8ff', '#6fae5c'], ['blossom', 70, 90, 22, 0, '#ffe066', '#ff9f43'],
      ['leaf', 24, 104, 14, -20, '#9fd18a', '#6fae5c'], ['daisy', 112, 112, 14, 0, '#ffffff', '#ffc94a']]),
  };

  // Preset entries the cover system understands as "preset:<key>".
  const PRESETS = {
    bows: { label: 'Bows', css: PATTERNS.bows },
    hearts: { label: 'Hearts', css: PATTERNS.hearts },
    stars: { label: 'Stars', css: PATTERNS.stars },
    cherries: { label: 'Cherries', css: PATTERNS.cherries },
    daisies: { label: 'Daisies', css: PATTERNS.daisies },
    tulips: { label: 'Tulips', css: PATTERNS.tulips },
    petals: { label: 'Petals', css: PATTERNS.petals },
    wildflowers: { label: 'Wildflowers', css: PATTERNS.wildflowers },
    meadow: { label: 'Meadow', css: SCENES.meadow },
    sunset: { label: 'Sunset field', css: SCENES.sunset },
    forest: { label: 'Pine forest', css: SCENES.forest },
    seaside: { label: 'Seaside town', css: SCENES.seaside },
    night: { label: 'Starry night', css: SCENES.night },
    spring: { label: 'Spring hills', css: SCENES.spring },
  };

  const PACKS = [
    { id: 'pastel', label: 'Sweet & pastel', desc: 'Bows, hearts, stars', covers: ['bows', 'hearts', 'stars', 'cherries'] },
    { id: 'garden', label: 'Flower garden', desc: 'Daisies, tulips, petals', covers: ['daisies', 'tulips', 'petals', 'wildflowers'] },
    { id: 'meadow', label: 'Painted meadow', desc: 'Soft painted landscapes', covers: ['meadow', 'spring', 'seaside', 'forest', 'sunset', 'night'] },
  ];

  /* ---------- Stickers for the corner of each course cover ---------- */
  const STICKER_SETS = {
    none: { label: 'None', list: [] },
    bows: { label: 'Bows', list: [['bow', '#ff8fb0', '#ff6f98'], ['bow', '#c79bff', '#a974f5'], ['bow', '#7cc4ff', '#4aa5ee']] },
    hearts: { label: 'Hearts', list: [['heart', '#ff7d9c'], ['heart', '#c79bff'], ['heart', '#ffb347']] },
    flowers: { label: 'Flowers', list: [['daisy', '#ffffff', '#ffc94a'], ['tulip', '#ff7d9c', '#6fae5c'], ['blossom', '#ffc2d6', '#f08fb0']] },
    stars: { label: 'Stars', list: [['star', '#ffd36e'], ['star', '#ffb3cf'], ['star', '#a7d8ff']] },
    sparkle: { label: 'Sparkles', list: [['sparkle', '#ffd36e', '#ffe9a8'], ['sparkle', '#c79bff', '#e5d4ff'], ['sparkle', '#7cc4ff', '#cbe8ff']] },
    butterfly: { label: 'Butterflies', list: [['butterfly', '#c79bff', '#7b52c9'], ['butterfly', '#ffb088', '#d96b43'], ['butterfly', '#8fd9b6', '#3d8f68']] },
    nature: { label: 'Nature', list: [['cloud', '#ffffff'], ['leaf', '#9fd18a', '#6fae5c'], ['cloud', '#e8f4ff']] },
    fruit: { label: 'Fruit', list: [['cherry', '#ff6b7a', '#4f9a5a'], ['berry', '#ff5c77', '#5aa469'], ['cherry', '#ff8594', '#4f9a5a']] },
    sky: { label: 'Moon & sun', list: [['moon', '#ffd36e', '#fff3c4'], ['sun', '#ffb347', '#ffd36e'], ['cloud', '#ffffff']] },
    cafe: { label: 'Study cafe', list: [['mug', '#d99b66', '#b07b4f'], ['book', '#7cc4ff', '#4a90d9'], ['mug', '#c98a7c', '#9c665a']] },
    paws: { label: 'Paws', list: [['paw', '#e8c4a2'], ['paw', '#ffb3c6'], ['paw', '#c9a68a']] },
    music: { label: 'Music', list: [['note', '#ff8fb0', '#ff6f98'], ['note', '#7cc4ff', '#4aa5ee'], ['note', '#9fd18a', '#5da652']] },
  };
  function parseStickers(val) {
    const raw = Array.isArray(val) ? val : typeof val === 'string' ? val.split(',') : [];
    return [...new Set(raw.map((s) => String(s).trim()).filter((k) => k && k !== 'none' && STICKER_SETS[k]?.list?.length))];
  }
  // One sticker as a CSS url(), with a soft white outline like a real sticker.
  // Supports a single set name or multiple selected sets (interleaved round-robin across courses).
  function sticker(val, n) {
    const sets = parseStickers(val);
    if (!sets.length) return null;
    const chosen = STICKER_SETS[sets[n % sets.length]].list;
    const round = Math.floor(n / sets.length);
    const [name, c, d] = chosen[round % chosen.length];
    const art = M[name](c, d || c);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 28 28"><g stroke="#fff" stroke-width="3" stroke-linejoin="round" opacity=".95">${art.replace(/fill="[^"]*"/g, 'fill="#fff"')}</g>${art}</svg>`;
    return svgUrl(svg);
  }

  CF.art = { PRESETS, PACKS, STICKER_SETS, parseStickers, sticker };
})();
