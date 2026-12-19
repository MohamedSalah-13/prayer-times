// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerNight = (() => {
  const { $, h, clock, dayName, hm, span, ltr } = PrayerUI;
  const { state } = PrayerState;
  const { timeOf, minuteOf, extraNote } = PrayerCalculations;

  function draw(o, today, zone, place) {
    // تدخل دقائق الاحتياط في الحساب نفسه، فيخرج المغرب والفجر هنا كما في بطاقات اليوم.
    const { night, duha } = PrayerEngine.nightTimes(o, today, zone, state.adjust);
    const { sunset, dawn, duration, midpoint, lastThird, clockShift } = night;
    const available = Number.isFinite(duration);
    // يتبع المغرب والفجر تقريب الصفحة في الوقت والتاريخ، وتبقى أجزاء الليل والضحى لأقرب دقيقة.
    const dateOf = (hours, key = '') => {
      const days = Math.floor(minuteOf(key, hours) / 1440);
      const date = new Date(Date.UTC(o.y, o.m - 1, o.d + days));
      return dayName(date.getUTCMonth() + 1, date.getUTCDate());
    };
    function showTime(id, hours, elapsed) {
      let label = dateOf(hours);
      if (clockShift && elapsed != null) {
        label += Math.abs(hours - sunset - elapsed) < 1e-6 ? ' · قبل تغيير الساعة' : ' · بعد تغيير الساعة';
      }
      $(id).replaceChildren(clock(hours, 60, true), h('small', null, label));
    }

    $('nightDate').textContent = `${place} · ضحى ${dayName(o.m, o.d)} ${o.y} والليلة التي تبدأ عند مغربه`;
    $('nightLength').textContent = hm(duration);
    $('nightValues').hidden = $('nightMath').hidden = !available;
    $('nightNote').hidden = available && !clockShift;
    if (available) {
      const added = extraNote({ fajr: 'الفجر', maghrib: 'المغرب' });
      showTime('nightMid', midpoint, duration / 2);
      showTime('lastThird', lastThird, duration * 2 / 3);
      $('nightStart').replaceChildren(`مغرب ${dateOf(sunset, 'maghrib')} `, h('bdi', null, timeOf('maghrib', sunset, true)));
      $('nightEnd').replaceChildren(`فجر ${dateOf(dawn, 'fajr')} `, h('bdi', null, timeOf('fajr', dawn, true)));
      $('nightMath').textContent = `مدة الليل ${ltr(span(duration))}، ونصفها ${ltr(span(duration / 2))}، وثلثها ${ltr(span(duration / 3))} (ساعة ودقيقة وثانية). `
        + (added ? `نحسب بعد دقائق الاحتياط (${added}) وقبل تقريب المواعيد.` : 'نحسب قبل تقريب المواعيد.');
      $('nightNote').textContent = clockShift
        ? `تتغيّر الساعة خلال الليل بمقدار ${Math.abs(clockShift * 60)} دقيقة ${clockShift > 0 ? 'للأمام' : 'للخلف'}. قُسّم الليل بحسب المدة الفعلية.` : '';
    } else {
      const missing = [];
      if (!Number.isFinite(sunset)) missing.push('غروب الشمس');
      if (!Number.isFinite(dawn)) missing.push(`فجر الغد بزاوية ${o.fajr}°`);
      $('nightNote').textContent = missing.length ? `تعذّر تقسيم الليل لغياب ${missing.join(' و')}.` : 'تعذّر تحديد مدة الليل.';
    }

    $('duhaLength').textContent = duha ? hm(duha.duration) : '—';
    $('duhaValues').hidden = !duha;
    if (duha) {
      showTime('duhaStart', duha.from);
      showTime('duhaEnd', duha.to);
      const added = extraNote({ sunrise: 'الشروق', dhuhr: 'الظهر' });
      $('duhaNote').textContent = 'تقديريًا من 15 دقيقة بعد الشروق إلى 15 دقيقة قبل الظهر.' + (added ? ` بعد دقائق الاحتياط (${added}).` : '');
    } else {
      $('duhaNote').textContent = Number.isFinite(today.sunrise.time)
        ? 'الفترة بين الشروق والظهر قصيرة لتقدير الضحى.' : 'تعذّر تقدير الضحى لغياب الشروق.';
    }
  }

  return { draw };
})();
