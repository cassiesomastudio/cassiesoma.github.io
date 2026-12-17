(() => {
  'use strict';

  const settings = document.currentScript?.dataset;
  if (!settings?.counterOrigin) return;
  let origin;
  try {
    const service = new URL(settings.counterOrigin);
    if (service.protocol !== 'https:' || service.username || service.password ||
        service.pathname !== '/' || service.search || service.hash ||
        !/^[a-z0-9-]+\.goatcounter\.com$/.test(service.hostname) || service.port) return;
    origin = service.origin;
  } catch { return; }

  const path = location.pathname === '/index.html' ? '/' : location.pathname;
  const baselines = new Map([
    ['/', 0], ['/studio.html', 0], ['/grooming.html', 960], ['/embodied-exhibitions.html', 0]
  ]);
  if (!baselines.has(path) || location.protocol !== 'https:' ||
      !['cassiesomastudio.com', 'www.cassiesomastudio.com'].includes(location.hostname) ||
      window.self !== window.top) return;

  const storageKey = 'skipgc';
  let optedOut = false;
  const preference = new URLSearchParams(location.search).get('counter');
  try {
    if (preference === 'off') localStorage.setItem(storageKey, 't');
    if (preference === 'on') localStorage.removeItem(storageKey);
    optedOut = localStorage.getItem(storageKey) === 't';
  } catch { /* An explicit off still applies without storage. */ }
  if (preference === 'off' || optedOut || navigator.doNotTrack === '1' ||
      navigator.globalPrivacyControl === true || typeof fetch !== 'function') return;

  const displayClass = '.site-visit-count';
  const gateContent = path === '/embodied-exhibitions.html' ?
    document.getElementById('age-content') : null;
  if (path === '/embodied-exhibitions.html' && !gateContent) return;

  const format = new Intl.NumberFormat('en-US');
  let started = false;
  let displayValue = null;
  const requestOptions = {credentials: 'omit', referrerPolicy: 'no-referrer'};

  const visibleTarget = () => {
    if (gateContent?.hidden) return null;
    return (gateContent || document).querySelector(displayClass);
  };
  const draw = () => {
    const counter = visibleTarget();
    if (!counter || displayValue === null) return;
    counter.textContent = `${format.format(displayValue)} ${displayValue === 1 ? 'visit' : 'visits'}`;
    counter.hidden = false;
  };

  function parseCount(data) {
    // GoatCounter returns count as a formatted string, e.g. "1,234".
    const value = data?.count;
    if (typeof value !== 'string' || !/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)$/.test(value)) return null;
    const views = Number(value.replaceAll(',', ''));
    return Number.isSafeInteger(views) ? views : null;
  }

  async function readCount() {
    const url = `${origin}/counter/${encodeURIComponent(path)}.json`;
    try {
      const response = await fetch(url, {...requestOptions, mode: 'cors'});
      const missingPath = response.status === 404;
      if (!response.ok && !missingPath) return;
      if (!response.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return;
      const counted = parseCount(await response.json());
      // An enabled GoatCounter returns exactly JSON count '0' with a 404 for an unseen path.
      // A disabled counter returns 403; a generic missing endpoint may return HTML.
      if (counted === null || (missingPath && counted !== 0)) return;
      const total = counted + baselines.get(path);
      if (!Number.isSafeInteger(total)) return;
      displayValue = total;
      draw();
    } catch { /* An error or blocked endpoint should never display a made-up number. */ }
  }

  function startWhenVisible() {
    if (!visibleTarget() || document.visibilityState !== 'visible' || document.prerendering) return;
    if (started) { draw(); return; }
    started = true;
    // Public, path-only GoatCounter pixel endpoint. No page title, query, referrer,
    // screen dimensions, cookies, customer information, or adult art files.
    const hit = new URL('/count', origin);
    hit.searchParams.set('p', path);
    fetch(hit, {...requestOptions, mode: 'no-cors', keepalive: true, cache: 'no-store'}).catch(() => {});
    void readCount();
  }

  if (gateContent) {
    new MutationObserver(startWhenVisible).observe(gateContent, {
      childList: true, attributes: true, attributeFilter: ['hidden']
    });
  }
  document.addEventListener('visibilitychange', startWhenVisible);
  document.addEventListener('prerenderingchange', startWhenVisible);
  startWhenVisible();
})();
