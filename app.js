(function () {
  'use strict';

  var API_BASE = 'https://www.fadlullah.org.lb/webservices/MawakitAlSalatWebService.ashx';
  var DAY_MS = 86400000;

  // Order matches the office's own markers; `primary` = one of the 5 obligatory prayers.
  var ORDER = [
    { key: 'imsak', primary: false },
    { key: 'fajr', primary: true },
    { key: 'shourouk', primary: false },
    { key: 'doher', primary: true },
    { key: '3asr', primary: true },
    { key: 'maghreb', primary: true },
    { key: 'homra', primary: false },
    { key: '3asha', primary: true },
    { key: 'midnight', primary: false }
  ];

  var I18N = {
    ar: {
      names: { imsak: 'الإمساك', fajr: 'الفجر', shourouk: 'الشروق', doher: 'الظهر', '3asr': 'العصر', maghreb: 'المغرب', homra: 'غياب الشفق', '3asha': 'العشاء', midnight: 'منتصف الليل' },
      next: 'التالي', now: 'الآن', today: 'اليوم', prev: 'اليوم السابق', nextDay: 'اليوم التالي', goToday: 'العودة إلى اليوم',
      chooseCity: 'اختر المدينة', searchPlaceholder: 'ابحث عن مدينة...', myLocation: 'موقعي الحالي', locating: 'جارِ تحديد الموقع...',
      locationDenied: 'تم رفض إذن الموقع. فعّله من إعدادات الخصوصية', locationUnavailable: 'تعذر تحديد الموقع، حاول مرة أخرى', locationTimeout: 'استغرق تحديد الموقع وقتاً طويلاً، حاول مرة أخرى', locationUnsupported: 'الموقع غير مدعوم على هذا الجهاز',
      close: 'إغلاق', language: 'اللغة', nextPrayerAria: 'الصلاة التالية', listLabel: 'مواقيت اليوم',
      source: 'المواقيت بحسب مكتب سماحة السيد محمد حسين فضل الله', inWord: 'بعد', h: 'س', m: 'د',
      gregLocale: 'ar-LB-u-nu-latn'
    },
    en: {
      names: { imsak: 'Imsak', fajr: 'Fajr', shourouk: 'Sunrise', doher: 'Dhuhr', '3asr': 'Asr', maghreb: 'Maghrib', homra: 'End of twilight', '3asha': 'Isha', midnight: 'Midnight' },
      next: 'Next', now: 'Now', today: 'Today', prev: 'Previous day', nextDay: 'Next day', goToday: 'Back to today',
      chooseCity: 'Choose city', searchPlaceholder: 'Search a city...', myLocation: 'My location', locating: 'Locating...',
      locationDenied: 'Location permission denied. Enable it in Privacy settings', locationUnavailable: 'Could not determine location, try again', locationTimeout: 'Locating took too long, try again', locationUnsupported: 'Location is not supported on this device',
      close: 'Close', language: 'Language', nextPrayerAria: 'Next prayer', listLabel: "Today's times",
      source: 'Times per the office of Sayyid Mohammad Hussein Fadlallah', inWord: 'in', h: 'h', m: 'min',
      gregLocale: 'en-GB-u-nu-latn'
    }
  };

  var ICON_CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // One stroke path per prayer, following the sun's position through the day.
  var PRAYER_ICON_PATH = {
    fajr: 'M3 18h18M6 21h12M9 18a3 3 0 0 1 6 0M12 10.5v2.5M7.2 13.2l1.2 1.2M16.8 13.2l-1.2 1.2',
    doher: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
    '3asr': 'M6.5 10a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M10 3v1.8M3 10h1.8M15.2 10H17M5 5l1.3 1.3M15 5l-1.3 1.3M3 20h18',
    maghreb: 'M3 18h18M6 21h12M7 18a5 5 0 0 1 10 0M12 8.5V2.5M9.5 6L12 8.5L14.5 6M4.5 12.5l1.4 1.4M19.5 12.5l-1.4 1.4',
    '3asha': 'M12 3a6 6 0 0 0 9 9a9 9 0 1 1-9-9z'
  };

  // Secondary times shown as a small line under the primary prayer they belong to.
  var ATTACH = { fajr: ['imsak', 'shourouk'], maghreb: ['homra'], '3asha': ['midnight'] };

  // The city list (data/countries.json) only has English country/city names.
  // City names (proper nouns) stay as-is in both languages; country names are
  // translated via Intl.DisplayNames once we know each one's ISO 3166 code.
  var COUNTRY_ISO = {
    ALGERIA: 'DZ', ANGOLA: 'AO', ARGENTINA: 'AR', ARUBA: 'AW', AUSTRALIA: 'AU', AUSTRIA: 'AT',
    BAHAMAS: 'BS', BAHRAIN: 'BH', BANGLADESH: 'BD', BARBADOS: 'BB', BELARUS: 'BY', BELGIUM: 'BE',
    BENIN: 'BJ', BERMUDA: 'BM', BOLIVIA: 'BO', BOSNIA: 'BA', BOTSWANA: 'BW', BRAZIL: 'BR',
    BRUNEI: 'BN', BULGARIA: 'BG', BURKINAFASO: 'BF', BURUNDI: 'BI', CAMBODIA: 'KH', CAMEROON: 'CM',
    CANADA: 'CA', CAPEVERDE: 'CV', CENTRALAFRICA: 'CF', CENTRALAFERICA: 'CF', CHILE: 'CL', CHINA: 'CN',
    COCOS: 'CC', COLOMBIA: 'CO', COMOROS: 'KM', CONGO: 'CG', CORSICA: 'FR', COSTARICA: 'CR',
    COTEDIVOIRE: 'CI', CUBA: 'CU', CYPRUS: 'CY', CZECH: 'CZ', DENMARK: 'DK', DJIBOUTI: 'DJ',
    ECUADOR: 'EC', EGYPT: 'EG', EQUATORIALGUINEA: 'GQ', ESTONIA: 'EE', ETHIOPIA: 'ET', FINLAND: 'FI',
    FRANCE: 'FR', GABON: 'GA', GERMANY: 'DE', GHANA: 'GH', GREECE: 'GR', GREENLAND: 'GL', GUAM: 'GU',
    GUATEMALA: 'GT', HAITI: 'HT', HONDURAS: 'HN', HONGKONG: 'HK', HUNGARY: 'HU', ICELAND: 'IS',
    INDIA: 'IN', INDONESIA: 'ID', IRAN: 'IR', IRAQ: 'IQ', IRELAND: 'IE', ITALY: 'IT', IVORYCOAST: 'CI',
    JAMAICA: 'JM', JAPAN: 'JP', JORDAN: 'JO', KAZAKHSTAN: 'KZ', KENYA: 'KE', KUWAIT: 'KW', LAOS: 'LA',
    LATVIA: 'LV', LEBANON: 'LB', LIBERIA: 'LR', LIBYA: 'LY', LITHUANIA: 'LT', LUXEMBOURG: 'LU',
    MADAGASCAR: 'MG', MALAWI: 'MW', MALAYSIA: 'MY', MALI: 'ML', MALTA: 'MT', MAURITANIA: 'MR',
    MAURITIUS: 'MU', MEXICO: 'MX', MOROCCO: 'MA', MOZAMBIQUE: 'MZ', MYANMAR: 'MM', NAMIBIA: 'NA',
    NEPAL: 'NP', NETHERLANDS: 'NL', NEWCALEDONIA: 'NC', NEWZEALAND: 'NZ', NICARAGUA: 'NI', NIGER: 'NE',
    NIGERIA: 'NG', NORWAY: 'NO', OMAN: 'OM', PAKISTAN: 'PK', PALAU: 'PW', PALESTINE: 'PS', PANAMA: 'PA',
    PARAGUAY: 'PY', PERU: 'PE', PHILIPPINES: 'PH', POLAND: 'PL', PORTUGAL: 'PT', PUERTORICO: 'PR',
    QATAR: 'QA', ROMANIA: 'RO', RUSSIA: 'RU', RWANDA: 'RW', SAUDIARABIA: 'SA', SINGAPORE: 'SG',
    SLOVAKIA: 'SK', SOLOMONISLAND: 'SB', SOLOMONISLANDS: 'SB', SOMALIA: 'SO', SOUTHAFRICA: 'ZA',
    SOUTHKOREA: 'KR', SPAIN: 'ES', SRILANKA: 'LK', SWEDEN: 'SE', SWITZERLAND: 'CH', SYRIA: 'SY',
    TAIWAN: 'TW', TANZANIA: 'TZ', THAILAND: 'TH', TUNISIA: 'TN', UGANDA: 'UG', UK: 'GB', UKRAINE: 'UA',
    URUGUAY: 'UY', USA: 'US', VENEZUELA: 'VE', VIETNAM: 'VN', YEMEN: 'YE', ZAIRE: 'CD', ZAMBIA: 'ZM',
    ZIMBABWE: 'ZW', SUDAN: 'SD', ERITREA: 'ER', CHAD: 'TD', SENEGAL: 'SN', GAMBIA: 'GM',
    SIERRALEONE: 'SL', AFGHANISTAN: 'AF', TURKEY: 'TR', AZERBAIJAN: 'AZ', UZBEKISTAN: 'UZ', GUYANA: 'GY',
    ALBANIA: 'AL', KYRGYZSTAN: 'KG', TAJIKISTAN: 'TJ', TURKMENISTAN: 'TM', SURINAME: 'SR', TOGO: 'TG',
    MALDIVES: 'MV', GUINEABISSAU: 'GW', GUINEA: 'GN', WALES: 'GB', SCOTLAND: 'GB', GEORGIA: 'GE',
    DOMINICANREPUBLIC: 'DO', GRENADA: 'GD'
  };
  var displayNamesCache = {}; // "iso|lang" -> localized name
  function normalizeCountry(country) { return String(country || '').toUpperCase().replace(/[^A-Z]/g, ''); }
  function countryISO(country) {
    var norm = normalizeCountry(country);
    if (norm.indexOf('UAE') === 0) return 'AE';
    return COUNTRY_ISO[norm] || null;
  }
  function countryDisplayName(country, lang) {
    var iso = countryISO(country);
    if (!iso) return country; // no mapping: fall back to the raw (English) name
    var cacheKey = iso + '|' + lang;
    if (displayNamesCache[cacheKey]) return displayNamesCache[cacheKey];
    try {
      var name = new Intl.DisplayNames([lang], { type: 'region' }).of(iso);
      displayNamesCache[cacheKey] = name;
      return name;
    } catch (e) {
      return country;
    }
  }

  var state = {
    lang: localStorage.getItem('pt_lang') || 'ar',
    city: null,
    viewDate: startOfDay(new Date()),
    countries: null,
    sheetOpen: false
  };
  try {
    var savedCity = localStorage.getItem('pt_city');
    if (savedCity) {
      var parsedCity = JSON.parse(savedCity);
      if (parsedCity && (parsedCity.type === 'geo' || parsedCity.city)) state.city = parsedCity;
    }
  } catch (e) { /* ignore */ }
  if (!state.city) state.city = { type: 'id', id: 597, city: 'Beirut', country: 'LEBANON' };

  var cache = {}; // key -> { promise, data, error }

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function formatDateForApi(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }

  function cityKey() {
    return state.city.type === 'geo'
      ? 'geo:' + state.city.lat.toFixed(3) + ',' + state.city.lon.toFixed(3)
      : 'id:' + state.city.id;
  }

  function getBrowserTimeZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; }
  }

  function buildFormBody(date) {
    var params = new URLSearchParams();
    params.set('toHijriDate', '');
    params.set('fromHijriDate', '');
    params.set('miladiDate', formatDateForApi(date));
    params.set('rangeType', 'day');
    params.set('calendarType', 'Gregorian');
    if (state.city.type === 'geo') {
      params.set('countryCode', '');
      params.set('latitude', String(state.city.lat));
      params.set('longitude', String(state.city.lon));
    } else {
      params.set('countryCode', String(state.city.id));
      params.set('latitude', '');
      params.set('longitude', '');
    }
    params.set('elevation', '');
    params.set('timeZoneString', getBrowserTimeZone());
    params.set('LangString', state.lang);
    return params;
  }

  function timeStrToMinutes(str) {
    var p = str.split(':');
    if (p.length < 2) return null;
    return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
  }

  function parseResponseHtml(html) {
    var byKey = {};
    var itemRe = /<img src="\/images\/([a-zA-Z0-9]+)\.svg"[^>]*>\s*<div>([^<]*)<\/div>\s*<div class="[^"]*d-block">([^<]*)<\/div>/g;
    var m;
    while ((m = itemRe.exec(html))) {
      byKey[m[1]] = m[3].trim();
    }
    var dateRe = /<div class="text-content" dir='rtl'>([^<]*)<\/div>/;
    var dm = dateRe.exec(html);
    var hijriLabel = dm ? dm[1].trim() : '';
    var items = ORDER.map(function (o) {
      var time = byKey[o.key] || '';
      return { key: o.key, primary: o.primary, time: time, minutes: time ? timeStrToMinutes(time) : null };
    });
    return { items: items, hijriLabel: hijriLabel };
  }

  function fetchDay(date) {
    var body = buildFormBody(date);
    return fetch(API_BASE + '?action=CallAllFunctionsAsync', { method: 'POST', body: body })
      .then(function (r) { return r.json(); })
      .then(function (json) {
        if (json.error) throw new Error(json.message || 'error');
        return parseResponseHtml(json.data || '');
      });
  }

  // Loads the viewed day plus its two neighbors (so pre-Imsak / post-Midnight
  // edge cases at the start/end of the day resolve without a visible delay).
  function loadAroundDate(centerDate) {
    var ck = cityKey();
    [-1, 0, 1].forEach(function (off) {
      var d = addDays(centerDate, off);
      var key = ck + '|' + dateKey(d) + '|' + state.lang;
      if (cache[key]) return;
      var entry = { promise: null, data: null, error: null };
      cache[key] = entry;
      entry.promise = fetchDay(d).then(function (data) {
        entry.data = data;
        renderMain();
      }).catch(function (err) {
        entry.error = err;
        renderMain();
      });
    });
    return cache[ck + '|' + dateKey(centerDate) + '|' + state.lang];
  }

  function getCached(date) {
    var key = cityKey() + '|' + dateKey(date) + '|' + state.lang;
    var entry = cache[key];
    return entry && entry.data ? entry.data : null;
  }

  function nowMinutes() {
    var n = new Date();
    return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60;
  }

  function fmtCountdown(remainMin) {
    var remainSec = Math.max(0, Math.round(remainMin * 60));
    var h = Math.floor(remainSec / 3600);
    var m = Math.floor((remainSec % 3600) / 60);
    var s = remainSec % 60;
    return h + ':' + pad(m) + ':' + pad(s);
  }

  // Indices of the 5 obligatory prayers within ORDER/today.items.
  var PRIMARY_IDX = ORDER.map(function (o, k) { return o.primary ? k : -1; }).filter(function (k) { return k !== -1; });
  var FIRST_IDX = PRIMARY_IDX[0]; // fajr
  var LAST_IDX = PRIMARY_IDX[PRIMARY_IDX.length - 1]; // 3asha

  function compute() {
    var T = I18N[state.lang];
    var today = getCached(state.viewDate);
    if (!today) return null;

    var isToday = sameDay(state.viewDate, new Date());
    var curIdx = -1, nextIdx = -1, curMin = null, nextMin = null, fromText = '', toText = '', nextName = '—';

    if (isToday) {
      var now = nowMinutes();
      var cur = -1;
      PRIMARY_IDX.forEach(function (k) { if (today.items[k].minutes !== null && today.items[k].minutes <= now) cur = k; });

      if (cur === -1) {
        // Before Fajr: "current" is yesterday's Isha (not a row in today's list).
        nextIdx = FIRST_IDX;
        nextMin = today.items[FIRST_IDX].minutes;
        nextName = T.names[ORDER[FIRST_IDX].key];
        var prev = getCached(addDays(state.viewDate, -1));
        if (prev && prev.items[LAST_IDX].minutes !== null) {
          curMin = prev.items[LAST_IDX].minutes - 1440;
          fromText = T.names[ORDER[LAST_IDX].key] + ' ' + prev.items[LAST_IDX].time;
        }
        toText = nextName + ' ' + today.items[FIRST_IDX].time;
      } else if (cur === LAST_IDX) {
        // After Isha: "next" is tomorrow's Fajr (not a row in today's list).
        curIdx = LAST_IDX;
        curMin = today.items[LAST_IDX].minutes;
        fromText = T.names[ORDER[LAST_IDX].key] + ' ' + today.items[LAST_IDX].time;
        var next = getCached(addDays(state.viewDate, 1));
        if (next && next.items[FIRST_IDX].minutes !== null) {
          nextMin = next.items[FIRST_IDX].minutes + 1440;
          nextName = T.names[ORDER[FIRST_IDX].key];
          toText = nextName + ' ' + next.items[FIRST_IDX].time;
        }
      } else {
        curIdx = cur;
        nextIdx = PRIMARY_IDX[PRIMARY_IDX.indexOf(cur) + 1];
        curMin = today.items[curIdx].minutes;
        nextMin = today.items[nextIdx].minutes;
        nextName = T.names[ORDER[nextIdx].key];
        fromText = T.names[ORDER[curIdx].key] + ' ' + today.items[curIdx].time;
        toText = nextName + ' ' + today.items[nextIdx].time;
      }
    }

    var hasTarget = isToday && curMin !== null && nextMin !== null;
    var progress = hasTarget ? Math.min(1, Math.max(0, (nowMinutes() - curMin) / Math.max(1, nextMin - curMin))) : 0;
    var remain = hasTarget ? nextMin - nowMinutes() : null;
    var inShort = '';
    if (hasTarget) {
      var rm = Math.ceil(remain);
      inShort = T.inWord + ' ' + (rm >= 60 ? Math.floor(rm / 60) + T.h + ' ' + (rm % 60) + T.m : rm + ' ' + T.m);
    }

    var cells = PRIMARY_IDX.map(function (k) {
      var it = today.items[k];
      var sub = (ATTACH[it.key] || []).map(function (subKey) {
        var j = ORDER.map(function (o) { return o.key; }).indexOf(subKey);
        return T.names[subKey] + ' ' + (today.items[j].time || '—');
      }).join(' · ');
      return {
        key: it.key,
        label: T.names[it.key],
        time: it.time || '—',
        sub: sub,
        current: isToday && k === curIdx,
        next: isToday && k === nextIdx
      };
    });

    return {
      T: T, cells: cells, hijri: today.hijriLabel, isToday: isToday,
      hasTarget: hasTarget, countdown: hasTarget ? fmtCountdown(remain) : '--:--:--',
      progressPct: (progress * 100).toFixed(1) + '%',
      nextName: nextName, fromText: fromText, toText: toText, inShort: inShort
    };
  }

  // ---- DOM refs ----
  var el = {};
  function cacheEls() {
    ['cityChip', 'cityLabel', 'locateBtn', 'langEn', 'langAr', 'langGroup',
      'prevDay', 'nextDay', 'todayBtn', 'gregDate', 'hijriDate', 'todayPill',
      'hero', 'nextLead', 'nextName', 'count', 'fill', 'fromText', 'toText',
      'grid', 'sourceLine',
      'sheet', 'sheetBackdrop', 'sheetPanel', 'sheetTitle', 'citySearch', 'cityOptList'].forEach(function (id) {
      el[id] = document.getElementById(id);
    });
  }

  function cityDisplayLabel() {
    var T = I18N[state.lang];
    if (state.city.type === 'geo') return T.myLocation;
    return state.city.city + ' · ' + countryDisplayName(state.city.country, state.lang);
  }

  function renderMain() {
    var T = I18N[state.lang];
    var ar = state.lang === 'ar';
    document.documentElement.lang = state.lang;
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
    document.title = ar ? 'مواقيت الصلاة' : 'Prayer Times';

    el.cityLabel.textContent = cityDisplayLabel();
    el.cityChip.setAttribute('aria-label', T.chooseCity);
    el.locateBtn.setAttribute('aria-label', T.myLocation);
    el.langGroup.setAttribute('aria-label', T.language);
    el.langEn.setAttribute('aria-pressed', String(!ar));
    el.langAr.setAttribute('aria-pressed', String(ar));
    el.sheetTitle.textContent = T.chooseCity;
    el.sheetPanel.setAttribute('aria-label', T.chooseCity);
    el.sheetBackdrop.setAttribute('aria-label', T.close);
    el.hero.setAttribute('aria-label', T.nextPrayerAria);
    el.grid.setAttribute('aria-label', T.listLabel);
    el.citySearch.placeholder = T.searchPlaceholder;
    el.sourceLine.textContent = T.source;

    var greg = new Intl.DateTimeFormat(T.gregLocale, { weekday: 'long', day: 'numeric', month: 'long' }).format(state.viewDate);
    el.gregDate.textContent = greg;
    var isToday = sameDay(state.viewDate, new Date());
    el.todayPill.hidden = isToday;
    el.todayPill.textContent = T.today;
    el.todayBtn.setAttribute('aria-label', T.goToday);
    el.prevDay.setAttribute('aria-label', T.prev);
    el.nextDay.setAttribute('aria-label', T.nextDay);

    var v = compute();

    if (!v) {
      el.hijriDate.textContent = '—';
      el.hero.hidden = true;
      el.grid.innerHTML = '<li class="loading">' + (ar ? 'جارِ التحميل...' : 'Loading...') + '</li>';
      return;
    }

    el.hijriDate.textContent = v.hijri || '—';

    if (v.isToday) {
      el.hero.hidden = false;
      el.nextLead.textContent = T.next;
      el.nextName.textContent = v.nextName;
      el.count.textContent = v.countdown;
      el.fill.style.width = v.progressPct;
      el.fromText.textContent = v.fromText;
      el.toText.textContent = v.toText;
    } else {
      el.hero.hidden = true;
    }

    var html = '';
    v.cells.forEach(function (c) {
      var cls = 'cell' + (c.current ? ' current' : '') + (c.next ? ' next' : '');
      var status = c.current ? T.now : (c.next ? v.inShort : '');
      html += '<li class="' + cls + '"' + (c.current ? ' aria-current="time"' : '') + '>' +
        '<svg class="ico" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + PRAYER_ICON_PATH[c.key] + '"/></svg>' +
        '<span class="names"><span class="label">' + c.label + '</span>' + (c.sub ? '<span class="sub">' + c.sub + '</span>' : '') + '</span>' +
        (status ? '<span class="status">' + status + '</span>' : '') +
        '<span class="spacer"></span>' +
        '<span class="time num" dir="ltr">' + c.time + '</span>' +
        '</li>';
    });
    el.grid.innerHTML = html;
  }

  // ---- City sheet ----
  function loadCountries() {
    if (state.countries) return Promise.resolve(state.countries);
    return fetch('data/countries.json').then(function (r) { return r.json(); }).then(function (list) {
      state.countries = list;
      return list;
    });
  }

  function escAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }

  function renderCityOptions(query) {
    var list = state.countries || [];
    var q = (query || '').trim().toLowerCase();
    var filtered = q ? list.filter(function (c) { return c.label.toLowerCase().indexOf(q) !== -1; }) : list.slice(0, 80);
    if (filtered.length > 200) filtered = filtered.slice(0, 200);
    var html = '';
    filtered.forEach(function (c) {
      var selected = state.city.type === 'id' && state.city.id === c.id;
      html += '<button class="opt" data-act="selectCity" data-id="' + c.id + '" data-city="' + escAttr(c.city) + '" data-country="' + escAttr(c.country) + '" aria-pressed="' + selected + '">' +
        '<span>' + c.city + ' <span class="ci-country">' + countryDisplayName(c.country, state.lang) + '</span></span>' +
        (selected ? ICON_CHECK : '') + '</button>';
    });
    el.cityOptList.innerHTML = html || '<div class="loading">—</div>';
  }

  function openSheet() {
    state.sheetOpen = true;
    el.sheet.classList.add('open');
    el.citySearch.value = '';
    loadCountries().then(function () { renderCityOptions(''); });
    setTimeout(function () { el.citySearch.focus(); }, 150);
  }
  function closeSheet() {
    state.sheetOpen = false;
    el.sheet.classList.remove('open');
  }

  function selectCity(id, city, country) {
    state.city = { type: 'id', id: id, city: city, country: country };
    localStorage.setItem('pt_city', JSON.stringify(state.city));
    closeSheet();
    renderMain();
    loadAroundDate(state.viewDate).promise.then(renderMain);
  }

  function showLocateError(msg) {
    el.cityLabel.textContent = msg;
    setTimeout(renderMain, 3000); // revert to the normal city label after a moment
  }

  function useGeolocation() {
    var T = I18N[state.lang];
    if (!navigator.geolocation) { showLocateError(T.locationUnsupported); return; }
    el.cityLabel.textContent = T.locating;
    navigator.geolocation.getCurrentPosition(function (pos) {
      state.city = { type: 'geo', lat: pos.coords.latitude, lon: pos.coords.longitude };
      localStorage.setItem('pt_city', JSON.stringify(state.city));
      renderMain();
      loadAroundDate(state.viewDate).promise.then(renderMain);
    }, function (err) {
      if (window.console) console.warn('geolocation error', err);
      if (err.code === err.PERMISSION_DENIED) showLocateError(T.locationDenied);
      else if (err.code === err.TIMEOUT) showLocateError(T.locationTimeout);
      else showLocateError(T.locationUnavailable);
    }, { timeout: 8000, maximumAge: 60000 });
  }

  // ---- Events ----
  function bindEvents() {
    el.cityChip.addEventListener('click', openSheet);
    el.locateBtn.addEventListener('click', useGeolocation);
    el.sheetBackdrop.addEventListener('click', closeSheet);
    el.citySearch.addEventListener('input', function () { renderCityOptions(el.citySearch.value); });
    el.cityOptList.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act="selectCity"]');
      if (!b) return;
      selectCity(parseInt(b.getAttribute('data-id'), 10), b.getAttribute('data-city'), b.getAttribute('data-country'));
    });

    el.langEn.addEventListener('click', function () { setLang('en'); });
    el.langAr.addEventListener('click', function () { setLang('ar'); });

    el.prevDay.addEventListener('click', function () { changeDate(-1); });
    el.nextDay.addEventListener('click', function () { changeDate(1); });
    el.todayBtn.addEventListener('click', function () {
      state.viewDate = startOfDay(new Date());
      loadAroundDate(state.viewDate);
      renderMain();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.sheetOpen) closeSheet();
    });
  }

  function setLang(lang) {
    state.lang = lang;
    localStorage.setItem('pt_lang', lang);
    loadAroundDate(state.viewDate);
    renderMain();
  }

  function changeDate(delta) {
    state.viewDate = addDays(state.viewDate, delta);
    loadAroundDate(state.viewDate);
    renderMain();
  }

  function applyThemeFromUrl() {
    var theme = new URLSearchParams(location.search).get('theme');
    document.documentElement.classList.toggle('theme-green', theme === 'green');
  }

  function init() {
    applyThemeFromUrl();
    cacheEls();
    bindEvents();
    loadAroundDate(state.viewDate);
    renderMain();
    setInterval(renderMain, 1000);

    if ('serviceWorker' in navigator) {
      var refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
      navigator.serviceWorker.register('sw.js').then(function (reg) { reg.update(); }).catch(function () {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
