(() => {
  const key = 'cassie-soma.embodied-exhibitions.18-plus.v1';
  const gate = document.getElementById('age-gate');
  const content = document.getElementById('age-content');
  const template = document.getElementById('age-template');
  const enter = document.getElementById('enter-age');
  function storage(action, ...args) {
    try { return window.sessionStorage[action](key, ...args); }
    catch { return null; }
  }
  function open(focus) {
    if (!content.hasChildNodes()) content.append(template.content.cloneNode(true));
    gate.hidden = true;
    content.hidden = false;
    window.dispatchEvent(new Event('studio:age-open'));
    content.querySelector('#close-age').onclick = () => {
      storage('removeItem');
      window.dispatchEvent(new Event('studio:age-close'));
      content.replaceChildren();
      content.hidden = true;
      gate.hidden = false;
      enter.focus();
      window.scrollTo(0, 0);
    };
    const anchor = location.hash && document.getElementById(location.hash.slice(1));
    if (anchor && content.contains(anchor)) requestAnimationFrame(() => anchor.scrollIntoView({block:'start'}));
    else if (focus) content.querySelector('#gallery-heading')?.focus();
  }
  enter.onclick = () => { storage('setItem', 'confirmed'); open(true); };
  if (storage('getItem') === 'confirmed') open(false);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !gate.hidden && storage('getItem') === 'confirmed') open(false);
    if (event.persisted && !content.hidden && storage('getItem') !== 'confirmed') {
      window.dispatchEvent(new Event('studio:age-close'));
      content.replaceChildren(); content.hidden = true; gate.hidden = false;
    }
  });
})();
