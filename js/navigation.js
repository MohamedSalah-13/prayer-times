// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

(() => {
  const { $ } = PrayerUI;
  const nav = $('sectionNav'), toggle = $('sectionToggle');
  const items = [...nav.querySelectorAll('[data-section]')].map(button => ({
    button, section: $(button.dataset.section)
  }));
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const close = () => toggle.setAttribute('aria-expanded', 'false');
  toggle.onclick = () => toggle.setAttribute('aria-expanded', !isOpen());
  nav.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen()) {
      close();
      toggle.focus();
    }
  });
  const closeOutside = e => { if (isOpen() && !nav.contains(e.target)) close() };
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);

  // الرابط مخصّص لاختيارات المستخدم. ننقل التركيز والصفحة دون تغيير الجزء بعد #.
  for (const { button, section } of items) {
    button.onclick = () => {
      close();
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    };
  }

  let current, pending = false;
  function update() {
    pending = false;
    const edge = nav.getBoundingClientRect().bottom + 26;
    let next = items[0];
    for (const item of items) {
      if (item.section.getBoundingClientRect().top > edge) break;
      next = item;
    }
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1) next = items[items.length - 1];
    if (current === next) return;
    current?.button.removeAttribute('aria-current');
    current = next;
    current.button.setAttribute('aria-current', 'location');
    $('currentSection').textContent = current === items[0] ? '' : current.button.textContent;
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => { close(); schedule() });
  new ResizeObserver(schedule).observe(document.body);
  schedule();
})();
