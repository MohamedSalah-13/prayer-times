// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerNavigation = (() => {
  const { $, h } = PrayerUI;
  const nav = $('sectionNav'), list = $('sectionList'), toggle = $('sectionToggle');
  const groups = [...document.querySelectorAll('main > .sectionGroup')];
  const settings = nav.querySelector('[data-section="settings"]');
  const items = [{ section: $('settings'), button: settings }];
  let menu, current, pending = false;

  // نبني الفهرس من الأقسام نفسها حتى تظل الأسماء والترتيب متطابقين.
  for (const group of groups) {
    const summary = group.querySelector('summary'), name = summary.querySelector('.groupName').textContent;
    const sections = [...group.querySelectorAll('section[data-label]')];
    const links = h('div', { class: 'navLinks', id: group.id + 'Links', hidden: true });
    const title = h('button', { type: 'button', class: 'navTitle', 'data-group': group.id,
      'aria-expanded': 'false', 'aria-controls': links.id }, summary.querySelector('svg').cloneNode(true), name);
    list.append(h('div', { class: 'navGroup' }, title, links));
    summary.append(h('span', { class: 'groupCount' }, sections.length === 2 ? 'قسمان' : sections.length + ' أقسام'),
      h('span', { class: 'groupHint', 'aria-hidden': 'true' }, sections.map(s => s.dataset.label).join(' · ')));
    items.push({ section: summary, title });
    for (const section of sections) {
      const button = h('button', { type: 'button', 'data-section': section.id }, section.dataset.label);
      links.append(button);
      items.push({ section, button, title, group });
    }
    title.onclick = () => {
      const opening = links.hidden;
      closeMenu();
      if (!opening) return;
      menu = { title, links };
      links.hidden = false;
      title.setAttribute('aria-expanded', 'true');
      if (isOpen()) {
        const space = list.getBoundingClientRect();
        const excess = links.getBoundingClientRect().bottom - space.bottom;
        if (excess > 0) list.scrollTop += Math.min(excess, title.getBoundingClientRect().top - space.top);
      }
    };
    title.onkeydown = e => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      if (links.hidden) title.click();
      links.firstElementChild.focus();
    };
    group.addEventListener('toggle', syncGroups);
  }

  function syncGroups() {
    $('expandGroups').disabled = groups.every(group => group.open);
    $('collapseGroups').disabled = groups.every(group => !group.open);
    schedule();
  }
  function setGroups(open) {
    for (const group of groups) group.open = open;
    syncGroups();
    $(open ? 'collapseGroups' : 'expandGroups').focus({ preventScroll: true });
  }
  $('expandGroups').onclick = () => setGroups(true);
  $('collapseGroups').onclick = () => setGroups(false);

  function closeMenu() {
    if (!menu) return;
    menu.title.setAttribute('aria-expanded', 'false');
    menu.links.hidden = true;
    menu = null;
  }
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  function close() {
    closeMenu();
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.onclick = () => {
    if (isOpen()) return close();
    toggle.setAttribute('aria-expanded', 'true');
    list.scrollTop = 0;
  };
  nav.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || (!menu && !isOpen())) return;
    const trigger = isOpen() ? toggle : menu.title;
    close();
    trigger.focus();
  });
  function closeOutside(e) {
    if (!nav.contains(e.target)) close();
    // في قائمة الهاتف قد يتحرك الزر التالي تحت الإصبع إذا طُويت القائمة قبل اكتمال الضغط.
    else if (!isOpen() && menu && !menu.title.parentElement.contains(e.target)) closeMenu();
  }
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);

  // نفتح المجموعة قبل نقل التركيز، ونترك الجزء بعد # لاختيارات المكان والتاريخ.
  function go(id, focusId = id) {
    close();
    const section = $(id), group = section.closest('.sectionGroup');
    if (group) group.open = true;
    if (focusId === id) section.tabIndex = -1;
    $(focusId).focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
    schedule();
  }
  for (const { button, section } of items) {
    if (button) button.onclick = () => go(section.id);
  }

  function update() {
    pending = false;
    const edge = nav.getBoundingClientRect().bottom + 26;
    let next = items[0];
    for (const item of items) {
      if (item.group && !item.group.open) continue;
      if (item.section.getBoundingClientRect().top > edge) break;
      next = item;
    }
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1 && groups.at(-1).open) {
      next = items.at(-1);
    }
    if (current === next) return;
    current?.button?.removeAttribute('aria-current');
    current?.title?.removeAttribute('data-active');
    current = next;
    current.button?.setAttribute('aria-current', 'location');
    current.title?.setAttribute('data-active', '');
    $('currentSection').textContent = next === items[0] ? '' : (next.button || next.title).textContent;
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => { close(); schedule() });
  new ResizeObserver(schedule).observe(document.body);
  syncGroups();
  return { go };
})();
