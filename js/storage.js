// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// ما يطلب المستخدم حفظه على جهازه: اختياراته وأماكنه المفضلة. كل منها نص بصيغة الرابط، ويُفحص عند قراءته كما يُفحص الرابط.
const PrayerStorage = (() => {
  const CHOICES = 'prayer-times.choices', PLACES = 'prayer-times.places';
  const LIMIT = 24;

  // قد يمنع المتصفح التخزين أو تمتلئ مساحته، فتعمل الصفحة من دونه.
  function read(key) {
    try { return localStorage.getItem(key) } catch { return null }
  }
  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return true;
    } catch { return false }
  }
  const query = value => typeof value === 'string' && value.length > 0 && value.length <= 600 ? value : null;

  const choices = () => query(read(CHOICES));
  const saveChoices = value => write(CHOICES, value);
  const clearChoices = () => write(CHOICES, null);

  // المكان يُعرف بمدينته أو بإحداثياته، وما بعدها إعدادات حسابه. فلا يتكرر المكان نفسه بإعدادات مختلفة.
  function placeKey(value) {
    const q = new URLSearchParams(value);
    return q.get('c') || [q.get('lat'), q.get('lng')].join();
  }
  function places() {
    let list;
    try { list = JSON.parse(read(PLACES)) } catch { list = null }
    const seen = new Set(), out = [];
    for (const item of Array.isArray(list) ? list : []) {
      if (typeof item?.name !== 'string' || !item.name.trim() || !query(item.query)) continue;
      const key = placeKey(item.query);
      if (key === ',' || seen.has(key) || out.length === LIMIT) continue;
      seen.add(key);
      out.push({ name: item.name.trim().slice(0, 100), query: item.query });
    }
    return out;
  }
  const savePlaces = list => write(PLACES, list.length ? JSON.stringify(list) : null);
  // إضافة مكان محفوظ من قبل تحدّث إعداداته في موضعه.
  function addPlace(name, value) {
    const list = places(), at = list.findIndex(item => placeKey(item.query) === placeKey(value));
    if (at < 0 && list.length >= LIMIT) return false;
    list[at < 0 ? list.length : at] = { name, query: value };
    return savePlaces(list);
  }
  const removePlace = value => savePlaces(places().filter(item => placeKey(item.query) !== placeKey(value)));

  return { LIMIT, choices, saveChoices, clearChoices, placeKey, places, addPlace, removePlace };
})();
if (typeof module !== 'undefined') module.exports = PrayerStorage;
