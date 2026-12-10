// StudyRoom: Bionic reading for course content.
//
// Inside professor-written rich text (.user_content) each word's first few
// letters are bolded as fixation anchors. Every text node that gets converted is
// remembered and put back exactly as it was when the setting (or Flow) is off.

(() => {
  'use strict';
  const CF = window.CF;
  if (!CF || CF.readingAids) return;
  CF.readingAids = true;

  const ROOTS = '.user_content, .show-content.user_content, .discussion-entry .message, .ic-RichContent';
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'KBD', 'SAMP', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'SVG', 'MATH', 'B', 'STRONG']);
  const converted = new Map(); // span -> original Text node
  const WORD = /(\p{L}[\p{L}\p{M}'’-]*)/gu;

  const on = () => CF.active && CF.settings.bionic;

  function anchorLen(n) {
    if (n <= 3) return 1;
    if (n <= 6) return 2;
    return Math.ceil(n * 0.4);
  }

  function convert(text) {
    const value = text.nodeValue;
    if (!value || !/\p{L}{2,}/u.test(value)) return;
    const span = document.createElement('span');
    span.className = 'cf-bionic';
    let last = 0;
    for (const m of value.matchAll(WORD)) {
      if (m.index > last) span.append(value.slice(last, m.index));
      const w = m[0];
      const k = anchorLen(w.length);
      const b = document.createElement('b');
      b.className = 'cf-bionic__a';
      b.textContent = w.slice(0, k);
      span.append(b, w.slice(k));
      last = m.index + w.length;
    }
    if (last < value.length) span.append(value.slice(last));
    text.replaceWith(span);
    converted.set(span, text);
  }

  function walk(root) {
    if (root.closest?.('[contenteditable="true"], .cf-bionic, [data-cf]')) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        for (let p = n.parentElement; p && p !== root.parentElement; p = p.parentElement) {
          if (SKIP.has(p.tagName) || p.classList.contains('cf-bionic') || p.isContentEditable || p.classList.contains('MathJax') || p.tagName.includes('-')) {
            return NodeFilter.FILTER_REJECT;
          }
        }
        return n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (tw.nextNode()) nodes.push(tw.currentNode);
    nodes.forEach(convert);
  }

  function run() {
    if (!on()) { restore(); return; }
    document.querySelectorAll(ROOTS).forEach(walk);
  }

  function restore() {
    for (const [span, text] of converted) {
      if (span.isConnected) span.replaceWith(text);
    }
    converted.clear();
  }

  let q = 0;
  CF.whenBody(() => {
    new MutationObserver((records) => {
      if (!on() || q) return;
      // Ignore our own conversions.
      if (records.every((r) => [...r.addedNodes].every((n) => n.nodeType === 1 && n.classList?.contains('cf-bionic')))) return;
      q = setTimeout(() => { q = 0; run(); }, 250);
    }).observe(document.body, { childList: true, subtree: true });
  });

  CF.on('apply', run);
  CF.on('route', run);
  CF.on('teardown', restore);
})();
