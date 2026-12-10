const $ = (id) => document.getElementById(id);
const DEFAULTS = { enabled: true };

if (!/Mac/.test(navigator.platform)) $('kbd').textContent = 'Ctrl+,';
try {
  const v = chrome.runtime.getManifest().version;
  if (v && $('legal')) $('legal').textContent = `v${v} · Not affiliated with Instructure (Canvas LMS).`;
} catch {}

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const { cfSettings, customOrigins = [] } = await chrome.storage.local.get(['cfSettings', 'customOrigins']);
  let settings = { ...DEFAULTS, ...(cfSettings || {}) };

  let origin = null;
  try { origin = new URL(tab?.url || '').origin; } catch {}
  const isHttp = /^https?:/.test(origin || '');
  const onCanvas = isHttp && (/\.instructure\.com$/.test(new URL(origin).hostname) || customOrigins.includes(origin));

  function render() {
    $('enabled').setAttribute('aria-checked', String(settings.enabled));
    $('status').textContent = settings.enabled ? 'On. Turn off to see plain Canvas instantly.' : 'Off. You are seeing plain Canvas.';
    $('customize').disabled = !onCanvas;
  }
  render();

  $('enabled').addEventListener('click', async () => {
    settings = { ...settings, enabled: !settings.enabled };
    await chrome.storage.local.set({ cfSettings: settings });
    render();
  });

  $('customize').addEventListener('click', async () => {
    try { await chrome.tabs.sendMessage(tab.id, { type: 'canvasflow:open' }); } catch {}
    window.close();
  });

  if (isHttp && !onCanvas) {
    $('custom').hidden = false;
    $('add').addEventListener('click', async () => {
      $('add').disabled = true;
      const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
      if (!granted) { $('add').disabled = false; return; }
      await chrome.runtime.sendMessage({ type: 'add-origin', origin, tabId: tab.id });
      window.close();
    });
  }
})();
