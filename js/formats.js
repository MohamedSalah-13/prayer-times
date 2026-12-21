// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerFormats = (() => {
  const pad = n => String(n).padStart(2, '0');
  const date = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

  // نختار الأيام من بيانات السنة نفسها حتى تبقى الفواصل والتوقيت الصيفي كما في الصفحة.
  function schedule(days, y, period, dayIndex, hijriDate) {
    const rows = [];
    for (const [i, day] of days.entries()) {
      const { m, d } = day;
      if (period === 'day' && i !== dayIndex) continue;
      if (typeof period === 'number' && m !== period) continue;
      const hijri = hijriDate?.(y, m, d);
      if (period === 'ramadan' && hijri?.m !== 9) continue;
      rows.push({ ...day, y, date: date(y, m, d), hijri });
    }
    return rows;
  }

  function csv(rows) {
    function field(value) {
      let text = String(value ?? '').replace(/[\u2066-\u2069]/g, '');
      // أسماء الأماكن قد تأتي من رابط. لا نترك صيغة قابلة للتنفيذ في الخلية.
      if (/^\s*[=+@-]/.test(text) && !/^[+-]?\d+(\.\d+)?$/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    }
    return '\uFEFF' + rows.map(row => row.map(field).join(',')).join('\r\n') + '\r\n';
  }

  // عناوين جدول رأسه صف أو صفان. الخلية الممتدة على الصفين تبقى باسمها، وخلايا الصف الثاني يتبعها اسم مجموعتها.
  function headings([top = [], below = []]) {
    const rest = [...below];
    return top.flatMap(cell => cell.down > 1 || !rest.length ? [cell.text] : rest.splice(0, cell.across).map(sub => `${sub.text} ${cell.text}`));
  }

  // صفوف جدول مقسّم إلى مجموعات. الصف الذي يحمل اسم المجموعة وحده يصير عمودًا أول فيما يليه، ويُكمل الصف الناقص بخلايا فارغة حتى width.
  function grouped(rows, width) {
    let name = '';
    return rows.flatMap(({ cells, group }) => {
      if (group) { name = cells[0]; return [] }
      return [[name, ...cells, ...Array(Math.max(0, width - 1 - cells.length)).fill('')]];
    });
  }

  const stamp = ms => new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const escapeText = value => String(value).replace(/([\\;,])/g, '\\$1').replace(/\r\n?|\n/g, '\\n');

  // RFC 5545 يحدّد طول السطر بالبايت، وقد يشغل الحرف العربي أكثر من بايت.
  function fold(line) {
    if (line.length <= 18) return line;
    let result = '', size = 0;
    for (const ch of line) {
      const code = ch.codePointAt(0);
      const bytes = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
      if (size + bytes > 75) { result += '\r\n '; size = 1 }
      result += ch;
      size += bytes;
    }
    return result;
  }

  // minute تحدّد دقيقة كل موعد، وافتراضيًا أقرب دقيقة.
  const nearest = (key, hours) => Math.round(hours * 60);
  // guess في الصف يحمل المواعيد المقدَّرة، وguessed وصف قاعدتها. الموعد المقدَّر يُسمّى تقديريًا في عنوانه ووصفه.
  function calendar(rows, prayers, { place, description, title, hijri, guessed = '', minute = nearest }, now = Date.now()) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prayer Times//Arabic Timetable//AR',
      'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + escapeText(title)];
    const created = stamp(now);
    let count = 0;
    for (const row of rows) {
      const detail = [row.date, hijri && row.hijri ? date(row.hijri.y, row.hijri.m, row.hijri.d) + ' هـ' : '', description].filter(Boolean).join(' · ');
      for (const [key, name] of prayers) {
        const t = row.t[key];
        if (!Number.isFinite(t)) continue;
        // نحافظ على اليوم التالي للعشاء، ونطرح إزاحة كل يوم قبل إنشاء الموعد العالمي.
        const estimated = !!row.guess && key in row.guess;
        const start = stamp(Date.UTC(row.y, row.m - 1, row.d) + (minute(key, t) - Math.round(row.tz * 60)) * 60000);
        lines.push('BEGIN:VEVENT', `UID:${row.date}-${key}-${start}-${escapeText(place)}@prayer-times.local`,
          'DTSTAMP:' + created, 'DTSTART:' + start, 'TRANSP:TRANSPARENT',
          'SUMMARY:' + escapeText(name + (estimated ? ' (تقديري)' : '') + ' · ' + place), 'LOCATION:' + escapeText(place),
          'DESCRIPTION:' + escapeText([detail, estimated && guessed].filter(Boolean).join(' · ')), 'END:VEVENT');
        count++;
      }
    }
    lines.push('END:VCALENDAR');
    return { text: lines.map(fold).join('\r\n') + '\r\n', count };
  }

  return { schedule, csv, headings, grouped, calendar, date };
})();
if (typeof module !== 'undefined') module.exports = PrayerFormats;
