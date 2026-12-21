// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerNavigation = (() => {
  const { $, h } = PrayerUI;
  const { state, saveHash } = PrayerState;
  const nav = $('sectionNav'), list = $('sectionList'), toggle = $('sectionToggle');
  const groups = [...document.querySelectorAll('main > .sectionGroup')];
  const settings = nav.querySelector('[data-section="settings"]');
  const items = [{ section: $('settings'), button: settings }];
  let menu, current, pending = false, viewChanged;

  // نبني الفهرس من الأقسام نفسها حتى تظل الأسماء والترتيب متطابقين.
  for (const group of groups) {
    const summary = group.querySelector('summary'), name = summary.querySelector('.groupName').textContent;
    const sections = [...group.querySelectorAll('section[data-label]')];
    const links = h('div', { class: 'navLinks', id: group.id + 'Links', hidden: true });
    const title = h('button', { type: 'button', class: 'navTitle', 'data-group': group.id,
      'aria-expanded': 'false', 'aria-controls': links.id }, summary.querySelector('svg').cloneNode(true), name);
    list.append(h('div', { class: 'navGroup' }, title, links));
    summary.append(h('span', { class: 'groupCount' }), h('span', { class: 'groupHint', 'aria-hidden': 'true' }));
    items.push({ section: summary, title, heading: group });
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

  // العرض البسيط يُبقي الأقسام المعلَّمة بـ data-simple ومجموعاتها. لا يتغيّر الحساب ولا الاختيارات.
  const reachable = item => !item.section.hidden && !(item.group || item.heading)?.hidden;
  const countLabel = n => n === 1 ? 'قسم واحد' : n === 2 ? 'قسمان' : n <= 10 ? n + ' أقسام' : n + ' قسمًا';
  function showView() {
    const simple = state.view === 'simple';
    document.body.dataset.view = state.view;
    for (const { section, button, group } of items) {
      if (group) section.hidden = button.hidden = simple && section.dataset.simple === undefined;
    }
    for (const group of groups) {
      const shown = [...group.querySelectorAll('section[data-label]')].filter(section => !section.hidden);
      group.hidden = !shown.length;
      list.querySelector(`[data-group="${group.id}"]`).parentElement.hidden = group.hidden;
      group.querySelector('.groupCount').textContent = countLabel(shown.length);
      group.querySelector('.groupHint').textContent = shown.map(section => section.dataset.label).join(' · ');
    }
    $('viewSimple').setAttribute('aria-pressed', simple);
    $('viewFull').setAttribute('aria-pressed', !simple);
    syncGroups();
  }
  function setView(view) {
    if (state.view === view) return;
    state.view = view;
    close();
    showView();
    saveHash();
    viewChanged?.();
  }
  $('viewSimple').onclick = () => setView('simple');
  $('viewFull').onclick = () => setView('full');

  function syncGroups() {
    const shown = groups.filter(group => !group.hidden);
    $('expandGroups').disabled = shown.every(group => group.open);
    $('collapseGroups').disabled = shown.every(group => !group.open);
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
    // الوصول إلى قسم خارج العرض البسيط يعيد العرض المتقدم.
    if (section.hidden) setView('full');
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
      if (!reachable(item) || (item.group && !item.group.open)) continue;
      if (item.section.getBoundingClientRect().top > edge) break;
      next = item;
    }
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1 && groups.findLast(group => !group.hidden).open) {
      next = items.findLast(reachable);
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
  showView();
  return { go, onView(handler) { viewChanged = handler } };
})();
