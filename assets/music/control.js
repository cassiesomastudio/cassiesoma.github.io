(() => {
  const holder = document.querySelector('[data-studio-music]');
  if (!holder) return;
  const music = holder.querySelector('audio');
  const button = holder.querySelector('button');
  const label = holder.querySelector('[data-music-label]');
  const status = holder.querySelector('[role=status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = matchMedia('(prefers-reduced-data: reduce)');
  const preferenceKey = 'cassie-studio:music-enabled:v1';
  const playerKey = 'cassie-studio:music-player:v1';
  const identity = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36);
  const adult = holder.classList.contains('adult-gallery-music');
  const isArt = music.dataset.src === 'assets/music/art.mp3';
  const resumeKey = 'cassie-studio:art-track-position:v1';
  function isUnlocked() {
    if (!adult) return true;
    const exhibition = document.getElementById('age-content') || document.getElementById('adult');
    return Boolean(exhibition && !exhibition.hidden);
  }
  function rememberPosition() {
    if (isArt && music.currentTime > 0) {
      try { sessionStorage.setItem(resumeKey, String(music.currentTime)); } catch {}
    }
  }
  function resumePosition() {
    if (!isArt) return;
    try {
      const position = Number(sessionStorage.getItem(resumeKey));
      if (position > 0 && position < music.duration) music.currentTime = position;
    } catch {}
  }
  let generation = 0;
  let preference = read(preferenceKey);
  let active = false;
  let allowAutomatic = !reduced.matches && !saveData.matches && !navigator.connection?.saveData;
  let bus;
  try { bus = new BroadcastChannel('cassie-studio-music-v1'); } catch {}

  function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, value); } catch {} }
  function display(playing) {
    button.setAttribute('aria-pressed', String(playing));
    label.textContent = playing ? 'Music on' : 'Music off';
  }
  function stop(message = '') {
    generation++;
    active = false;
    music.pause();
    display(false);
    status.textContent = message;
  }
  function announce(action) {
    const event = JSON.stringify({ action, identity, nonce: Math.random() });
    save(playerKey, event);
    try { bus?.postMessage(event); } catch {}
  }
  function receive(payload) {
    let data;
    try { data = JSON.parse(payload); } catch { return; }
    if (!data || data.identity === identity) return;
    if (data.action === 'playing') stop();
  }
  async function start(manual) {
    const request = ++generation;
    if (!isUnlocked()) return;
    if (!manual && (!allowAutomatic || preference === 'off' || document.hidden)) return;
    if (!music.getAttribute('src')) {
      music.addEventListener('loadedmetadata', resumePosition, {once:true});
      music.src = music.dataset.src;
    }
    try {
      await music.play();
      if (request !== generation) return;
      active = true;
      if (manual) { preference = 'on'; save(preferenceKey, 'on'); }
      display(true);
      status.textContent = '';
      announce('playing');
    } catch (error) {
      if (request !== generation) return;
      active = false;
      display(false);
      if (manual) status.textContent = 'This track couldn’t start. Try again.';
      else if (error.name === 'NotAllowedError') status.textContent = '';
    }
  }

  button.addEventListener('click', () => {
    if (active || !music.paused) {
      preference = 'off';
      save(preferenceKey, 'off');
      stop();
    } else void start(true);
  });
  addEventListener('storage', event => {
    if (event.key === playerKey) receive(event.newValue);
    if (event.key === preferenceKey) {
      preference = event.newValue;
      if (preference === 'off') stop();
    }
  });
  bus?.addEventListener('message', event => receive(event.data));
  function checkPreferences() {
    allowAutomatic = !reduced.matches && !saveData.matches && !navigator.connection?.saveData;
    if (!allowAutomatic && preference !== 'on') stop();
  }
  reduced.addEventListener?.('change', checkPreferences);
  saveData.addEventListener?.('change', checkPreferences);
  navigator.connection?.addEventListener?.('change', checkPreferences);
  if (isArt) music.addEventListener('timeupdate', rememberPosition);
  if (adult) {
    addEventListener('studio:age-open', () => { holder.hidden = false; if (!active) void start(false); });
    addEventListener('studio:age-close', () => { rememberPosition(); stop(); holder.hidden = true; });
    holder.hidden = !isUnlocked();
  }
  addEventListener('pagehide', () => { rememberPosition(); stop(); });
  addEventListener('pageshow', event => { if (event.persisted) void start(false); });
  music.addEventListener('error', () => stop('This track is unavailable.'));
  button.hidden = false;
  void start(false);
})();
