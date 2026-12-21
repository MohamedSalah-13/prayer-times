// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerCatalog = (() => {
  // المدن وطرق الحساب مستقلة عن الواجهة ليشملها الفحص الآلي.
  const PRAYERS = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  const NAME = Object.fromEntries(PRAYERS);
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const HIJRI = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

  const WINDS = ['الشمال', 'الشمال الشرقي', 'الشرق', 'الجنوب الشرقي', 'الجنوب', 'الجنوب الغربي', 'الغرب', 'الشمال الغربي'];

  // usual ما يزيده تقويم الجهة على الحساب بالدقائق، كما قيس على جدولها الرسمي لسنة 2026 في tests/official.json.
  // ما يبعد أقل من دقيقة في المتوسط تقريب من الجهة، فلا يُكتب. usualNote ما ينبغي أن يعرفه من يأخذ هذه الدقائق.
  const METHODS = {
    egypt: { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    mwl: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    makkah: { name: 'أم القرى (مكة المكرمة)', fajr: 18.5, ishaMin: 90, ramadanMin: 120 },
    karachi: { name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
    isna: { name: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)', fajr: 15, isha: 15 },
    kuwait: { name: 'الكويت', fajr: 18, isha: 17.5 },
    qatar: { name: 'قطر', fajr: 18, ishaMin: 90, usual: { fajr: -1, maghrib: 2, isha: 2 } },
    dubai: { name: 'دبي', fajr: 18.2, isha: 18.2, usual: { sunrise: -4, dhuhr: 3, asr: 1, maghrib: 3 } },
    turkey: { name: 'رئاسة الشؤون الدينية التركية', fajr: 18, isha: 17, usual: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 } },
    morocco: { name: 'المغرب', fajr: 19, isha: 17, usual: { sunrise: -3, dhuhr: 5, maghrib: 4 },
      usualNote: 'قيست في الرباط. فرق الشروق والمغرب أكبر في تقويم المدن المرتفعة، فطابق تقويم مدينتك إن كانت منها.' },
    algeria: { name: 'الجزائر', fajr: 18, isha: 17, usual: { maghrib: 3 } },
    tunisia: { name: 'تونس', fajr: 18, isha: 18, usual: { dhuhr: 7, maghrib: 2 } },
    // كان الفجر في ماليزيا على 20° حتى أواخر 2019، ثم صار على 18°. سنغافورة وبروناي ما زالتا على 20°.
    jakim: { name: 'ماليزيا (JAKIM)', fajr: 18, isha: 18, usual: { fajr: 2, sunrise: -1, dhuhr: 3, asr: 2, maghrib: 2, isha: 2 } },
    singapore: { name: 'سنغافورة وبروناي', fajr: 20, isha: 18 },
    kemenag: { name: 'إندونيسيا (وزارة الشؤون الدينية)', fajr: 20, isha: 18, usual: { fajr: 3, sunrise: -3, dhuhr: 4, asr: 3, maghrib: 3, isha: 3 } },
    france: { name: 'اتحاد المنظمات الإسلامية في فرنسا', fajr: 12, isha: 12 },
  };
  // الطريقة التي تبدأ بها الصفحة لمكان جاء من البحث، بحسب رمز بلده. ما ليس هنا يبدأ برابطة العالم الإسلامي
  const BY_COUNTRY = {
    EG: 'egypt', SD: 'egypt', LY: 'egypt', SA: 'makkah', AE: 'dubai', KW: 'kuwait', QA: 'qatar', TR: 'turkey',
    PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi', ID: 'kemenag', MY: 'jakim', SG: 'singapore', BN: 'singapore',
    MA: 'morocco', DZ: 'algeria', TN: 'tunisia', US: 'isna', CA: 'isna', FR: 'france',
  };
  // المعرّف، الاسم، البلد، خط العرض، خط الطول، المنطقة الزمنية، الطريقة الافتراضية، رمز البلد، ثم 1 للعاصمة
  const CITIES = [
    ['cairo', 'القاهرة', 'مصر', 30.0444, 31.2357, 'Africa/Cairo', 'egypt', 'EG', 1],
    ['alexandria', 'الإسكندرية', 'مصر', 31.2001, 29.9187, 'Africa/Cairo', 'egypt', 'EG'],
    ['portsaid', 'بورسعيد', 'مصر', 31.2653, 32.3019, 'Africa/Cairo', 'egypt', 'EG'],
    ['suez', 'السويس', 'مصر', 29.9737, 32.5263, 'Africa/Cairo', 'egypt', 'EG'],
    ['ismailia', 'الإسماعيلية', 'مصر', 30.6043, 32.2722, 'Africa/Cairo', 'egypt', 'EG'],
    ['damietta', 'دمياط', 'مصر', 31.4165, 31.8133, 'Africa/Cairo', 'egypt', 'EG'],
    ['mansoura', 'المنصورة', 'مصر', 31.0364, 31.3807, 'Africa/Cairo', 'egypt', 'EG'],
    ['tanta', 'طنطا', 'مصر', 30.7885, 31.0019, 'Africa/Cairo', 'egypt', 'EG'],
    ['zagazig', 'الزقازيق', 'مصر', 30.5877, 31.5020, 'Africa/Cairo', 'egypt', 'EG'],
    ['fayoum', 'الفيوم', 'مصر', 29.3100, 30.8418, 'Africa/Cairo', 'egypt', 'EG'],
    ['benisuef', 'بني سويف', 'مصر', 29.0744, 31.0979, 'Africa/Cairo', 'egypt', 'EG'],
    ['minya', 'المنيا', 'مصر', 28.0919, 30.7581, 'Africa/Cairo', 'egypt', 'EG'],
    ['asyut', 'أسيوط', 'مصر', 27.1810, 31.1837, 'Africa/Cairo', 'egypt', 'EG'],
    ['sohag', 'سوهاج', 'مصر', 26.5570, 31.6948, 'Africa/Cairo', 'egypt', 'EG'],
    ['qena', 'قنا', 'مصر', 26.1642, 32.7267, 'Africa/Cairo', 'egypt', 'EG'],
    ['luxor', 'الأقصر', 'مصر', 25.6989, 32.6421, 'Africa/Cairo', 'egypt', 'EG'],
    ['aswan', 'أسوان', 'مصر', 24.0889, 32.8998, 'Africa/Cairo', 'egypt', 'EG'],
    ['hurghada', 'الغردقة', 'مصر', 27.2574, 33.8129, 'Africa/Cairo', 'egypt', 'EG'],
    ['sharm', 'شرم الشيخ', 'مصر', 27.9158, 34.3299, 'Africa/Cairo', 'egypt', 'EG'],
    ['arish', 'العريش', 'مصر', 31.1316, 33.7984, 'Africa/Cairo', 'egypt', 'EG'],
    ['matruh', 'مرسى مطروح', 'مصر', 31.3529, 27.2372, 'Africa/Cairo', 'egypt', 'EG'],
    ['riyadh', 'الرياض', 'السعودية', 24.7136, 46.6753, 'Asia/Riyadh', 'makkah', 'SA', 1],
    ['makkah', 'مكة المكرمة', 'السعودية', 21.4225, 39.8262, 'Asia/Riyadh', 'makkah', 'SA'],
    ['madinah', 'المدينة المنورة', 'السعودية', 24.4672, 39.6112, 'Asia/Riyadh', 'makkah', 'SA'],
    ['abudhabi', 'أبوظبي', 'الإمارات', 24.4512, 54.3970, 'Asia/Dubai', 'dubai', 'AE', 1],
    ['dubai', 'دبي', 'الإمارات', 25.2048, 55.2708, 'Asia/Dubai', 'dubai', 'AE'],
    ['kuwait', 'مدينة الكويت', 'الكويت', 29.3759, 47.9774, 'Asia/Kuwait', 'kuwait', 'KW', 1],
    ['doha', 'الدوحة', 'قطر', 25.2854, 51.5310, 'Asia/Qatar', 'qatar', 'QA', 1],
    ['manama', 'المنامة', 'البحرين', 26.2279, 50.5857, 'Asia/Bahrain', 'mwl', 'BH', 1],
    ['muscat', 'مسقط', 'عُمان', 23.5841, 58.4078, 'Asia/Muscat', 'mwl', 'OM', 1],
    ['sanaa', 'صنعاء', 'اليمن', 15.3545, 44.2065, 'Asia/Aden', 'mwl', 'YE', 1],
    ['amman', 'عمّان', 'الأردن', 31.9539, 35.9106, 'Asia/Amman', 'mwl', 'JO', 1],
    ['jerusalem', 'القدس', 'فلسطين', 31.7683, 35.2137, 'Asia/Jerusalem', 'mwl', 'PS', 1],
    ['beirut', 'بيروت', 'لبنان', 33.8933, 35.5016, 'Asia/Beirut', 'mwl', 'LB', 1],
    ['damascus', 'دمشق', 'سوريا', 33.5138, 36.2765, 'Asia/Damascus', 'mwl', 'SY', 1],
    ['baghdad', 'بغداد', 'العراق', 33.3152, 44.3661, 'Asia/Baghdad', 'mwl', 'IQ', 1],
    ['khartoum', 'الخرطوم', 'السودان', 15.5007, 32.5599, 'Africa/Khartoum', 'egypt', 'SD', 1],
    ['tripoli', 'طرابلس', 'ليبيا', 32.8872, 13.1913, 'Africa/Tripoli', 'egypt', 'LY', 1],
    ['tunis', 'تونس', 'تونس', 36.8065, 10.1815, 'Africa/Tunis', 'tunisia', 'TN', 1],
    ['algiers', 'الجزائر', 'الجزائر', 36.7538, 3.0588, 'Africa/Algiers', 'algeria', 'DZ', 1],
    ['rabat', 'الرباط', 'المغرب', 34.0209, -6.8416, 'Africa/Casablanca', 'morocco', 'MA', 1],
    ['ankara', 'أنقرة', 'تركيا', 39.9199, 32.8543, 'Europe/Istanbul', 'turkey', 'TR', 1],
    ['istanbul', 'إسطنبول', 'تركيا', 41.0082, 28.9784, 'Europe/Istanbul', 'turkey', 'TR'],
    ['islamabad', 'إسلام آباد', 'باكستان', 33.7215, 73.0433, 'Asia/Karachi', 'karachi', 'PK', 1],
    ['karachi', 'كراتشي', 'باكستان', 24.8607, 67.0011, 'Asia/Karachi', 'karachi', 'PK'],
    ['delhi', 'دلهي', 'الهند', 28.6139, 77.2090, 'Asia/Kolkata', 'karachi', 'IN', 1],
    ['dhaka', 'دكا', 'بنغلاديش', 23.8103, 90.4125, 'Asia/Dhaka', 'karachi', 'BD', 1],
    ['jakarta', 'جاكرتا', 'إندونيسيا', -6.2088, 106.8456, 'Asia/Jakarta', 'kemenag', 'ID', 1],
    ['kualalumpur', 'كوالالمبور', 'ماليزيا', 3.1390, 101.6869, 'Asia/Kuala_Lumpur', 'jakim', 'MY', 1],
    ['london', 'لندن', 'بريطانيا', 51.5074, -0.1278, 'Europe/London', 'mwl', 'GB', 1],
    ['paris', 'باريس', 'فرنسا', 48.8566, 2.3522, 'Europe/Paris', 'france', 'FR', 1],
    ['berlin', 'برلين', 'ألمانيا', 52.5200, 13.4050, 'Europe/Berlin', 'mwl', 'DE', 1],
    ['washington', 'واشنطن', 'الولايات المتحدة', 38.8951, -77.0364, 'America/New_York', 'isna', 'US', 1],
    ['newyork', 'نيويورك', 'الولايات المتحدة', 40.7128, -74.0060, 'America/New_York', 'isna', 'US'],
    ['ottawa', 'أوتاوا', 'كندا', 45.4112, -75.6981, 'America/Toronto', 'isna', 'CA', 1],
    ['toronto', 'تورنتو', 'كندا', 43.6532, -79.3832, 'America/Toronto', 'isna', 'CA'],
    ['canberra', 'كانبرا', 'أستراليا', -35.2835, 149.1281, 'Australia/Sydney', 'mwl', 'AU', 1],
    ['sydney', 'سيدني', 'أستراليا', -33.8688, 151.2093, 'Australia/Sydney', 'mwl', 'AU'],
  ].map(([id, name, country, lat, lng, zone, method, cc, capital]) => ({ id, name, country, lat, lng, zone, method, cc, capital: !!capital }));

  // قواعد تقدير ما لا تتحقق علامته في العروض العالية. تُكتب في الرابط بهذه الأسماء.
  const ESTIMATES = { half: 'نصف الليل', seventh: 'سُبع الليل', angle: 'نسبة الزاوية', parallel: 'القياس على خط العرض 45°' };

  // طريقتان قد تتفقان في الفجر وتختلفان في العشاء، أو تتفقان خارج رمضان فقط.
  function methodRule(method, key) {
    if (key === 'isha' && method.ishaMin) {
      return method.ramadanMin ? `${method.ishaMin} د · ${method.ramadanMin} في رمضان` : `${method.ishaMin} د بعد المغرب`;
    }
    return `${method[key]}°`;
  }

  return { PRAYERS, NAME, MONTHS, HIJRI, WINDS, METHODS, BY_COUNTRY, CITIES, ESTIMATES, methodRule };
})();
if (typeof module !== 'undefined') module.exports = PrayerCatalog;
