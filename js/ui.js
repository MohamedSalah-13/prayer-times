// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerUI = (() => {
  const E = PrayerEngine;
  const { MONTHS } = PrayerCatalog;

  const $ = id => document.getElementById(id);
  const h = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    for (const k in props || {}) k === 'class' ? e.className = props[k] : k in e ? e[k] = props[k] : e.setAttribute(k, props[k]);
    e.append(...kids.filter(x => x != null));
    return e;
  };
  const s = (tag, attrs, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  };

  // ---------- كتابة الأرقام ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = ({ y, m, d }) => `${y}-${pad(m)}-${pad(d)}`;
  const dayName = (m, d) => `${d} ${MONTHS[m - 1]}`;
  const clock = E.clock;
  function span(hours) {
    const t = Math.round(Math.abs(hours) * 3600);
    return `${Math.floor(t / 3600)}:${pad(Math.floor(t % 3600 / 60))}:${pad(t % 60)}`;
  }
  function seconds(sec) {
    const a = Math.round(Math.abs(sec));
    return a < 90 ? `${a} ث` : `${Math.floor(a / 60)} د ${a % 60} ث`;
  }
  const change = sec => !isFinite(sec) ? '' : Math.abs(sec) < 0.5 ? 'ثابت' : (sec > 0 ? 'يتأخر ' : 'يتقدّم ') + seconds(sec);
  const ltr = str => `\u2066${str}\u2069`;
  const deg = (v, n = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(n)}°`;
  const signed = (v, n = 4) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(n)}`;

  function hm(hours) {
    if (!isFinite(hours)) return '—';
    const t = Math.round(hours * 60);
    return `${Math.floor(t / 60)} س` + (t % 60 ? ` ${t % 60} د` : '');
  }

  return { $, h, s, iso, dayName, clock, span, seconds, change, ltr, deg, signed, hm };
})();
