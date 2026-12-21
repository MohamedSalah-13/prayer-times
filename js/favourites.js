// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// الأماكن المفضلة وتذكّر الاختيارات. لا يُكتب شيء على الجهاز قبل أن يضيف المستخدم مكانًا أو يفعّل التذكّر.
const PrayerFavourites = (() => {
  const { $, h, ltr, deg } = PrayerUI;
  const { state, placeQuery, restorePlace, remember, remembering, placeChanged } = PrayerState;
  const { params } = PrayerCalculations;
  const S = PrayerStorage;
  const failed = () => { $('inputNote').textContent = 'تعذّر الحفظ في هذا المتصفح. قد يكون التخزين ممنوعًا أو ممتلئًا.' };
  // المكان المكتوب بإحداثياته لا اسم له، فتميّزه إحداثياته.
  const title = () => state.city === 'other' && !state.found
    ? `${state.place} ${ltr(deg(state.lat))}، ${ltr(deg(state.lng))}` : state.place;

  function select(place) {
    if (!restorePlace(place.query)) {
      $('inputNote').textContent = `تعذّرت قراءة «${place.name}» من المفضلة. احذفه ثم أضفه من جديد.`;
      return;
    }
    placeChanged();
  }
  function remove(place, index) {
    if (!S.removePlace(place.query)) return failed();
    draw();
    // ينتقل التركيز إلى المكان التالي أو إلى زر الإضافة، حتى لا يضيع بعد حذف الزر.
    ($('favList').children[index]?.firstElementChild || $('favAdd')).focus();
  }

  function draw() {
    const query = placeQuery(), key = S.placeKey(query), list = S.places();
    const saved = list.find(place => S.placeKey(place.query) === key);
    $('favTitle').hidden = $('favList').hidden = !list.length;
    $('favList').replaceChildren(...list.map((place, i) => h('li', null,
      h('button', { type: 'button', class: 'btn', 'aria-pressed': String(place === saved), onclick: () => select(place) }, place.name),
      h('button', { type: 'button', class: 'btn', 'aria-label': `احذف ${place.name} من المفضلة`, onclick: () => remove(place, i) }, '×'))));
    const add = $('favAdd'), same = saved?.query === query;
    add.textContent = !saved ? 'أضف المكان إلى المفضلة' : same ? 'المكان في المفضلة' : 'حدّث إعدادات المكان في المفضلة';
    add.disabled = same || (!saved && list.length >= S.LIMIT);
    add.title = same ? '' : `يُحفظ ${title()} مع طريقة حسابه (${params().name}) وارتفاعه والتقريب ودقائق الاحتياط`;
    $('remember').checked = remembering();
    $('rememberNote').hidden = !remembering() && !list.length;
  }

  $('favAdd').onclick = () => {
    if (!S.addPlace(title(), placeQuery())) return failed();
    $('inputNote').textContent = '';
    draw();
  };
  $('remember').onchange = e => {
    if (!remember(e.target.checked)) failed();
    draw();
  };
  // قد تُفتح الصفحة في نافذتين، فتتبع كل منهما ما تحفظه الأخرى.
  window.addEventListener('storage', draw);
  return { draw };
})();
