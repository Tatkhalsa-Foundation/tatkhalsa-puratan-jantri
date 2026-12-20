import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {BARAH_MAHA_PAURIS} from '../data/barahMahaData';
import {resolveCitationReader} from '../data/citationSourcesData';
import {HISTORICAL_EVENTS} from '../data/eventsData';
import {PRECOMPUTED_LUNAR_2082_2084} from '../data/precomputedLunar2082_2084';
import {BIKRAMI_MONTHS, POTHI_BARAH_MAHA_URL, POTHI_BASE_URL, SOLAR_MONTH_SPANS} from '../data/sambatData';
import {formatLiveClockSnapshot} from '../hooks/useLiveClock';
import {computeLunarInfoForDate, decodeCompactLunarTuple} from './astronomy';
import {
  addDaysIso,
  BROWSEABLE_SOLAR_SPANS,
  diffDaysIso,
  formatDualTime,
  getAllDirectoryObservances,
  getBikramiSolarDate,
  getDirectoryObservancesForSambat,
  getEventsForDate,
  getJantriDay,
  getMonthCalendarGrid,
  getNextMilestones,
  getSolarMonthCalendarGrid,
  getSolarMonthSpanIndexForDate,
  getSolarMonthSpansForSambat,
  lookupGregorianToBikrami,
  toGurmukhiNumerals,
} from './bikramiEngine';
import {generateJantriIcs, generateSingleDayIcs, sanitizePersonalIcsField} from './icsExport';
import {
  getMaxDaysForBikramiMonth,
  getPersonalDatesForSolarDay,
  parsePersonalDates,
  resolveGregorianOccurrencesForPersonalDate,
  resolveNextOccurrenceForPersonalDate,
} from './personalDates';
import {getTomorrowObservances, shouldDispatchReminderForDate} from './purabReminders';
import React from 'react';
import {renderToString} from 'react-dom/server';
import App from '../App';
import {EventsDirectoryView} from '../components/EventsDirectoryView';
import {SangrandsTableView} from '../components/SangrandsTableView';
import {TabErrorBoundary} from '../components/TabErrorBoundary';
import {isChunkLoadError} from './lazyWithRetry';
import {buildDailyShareText, JANTRI_SHARE_URL} from './shareDailyJantri';
import {createDefaultPersistedState, parsePersistedState} from './statePersistence';

test('Tuesday Nov 24, 2026 resolves to 9 Maghar, Sambat 2083, Katak Puranmashi & 557th Parkash Purab of Sri Guru Nanak Dev Ji', () => {
  const day = getJantriDay('2026-11-24');
  assert.equal(day.weekdayIndex, 2); // Tuesday
  assert.equal(day.solar.sambat, 2083);
  assert.equal(day.solar.monthMeta.nameEn, 'Maghar');
  assert.equal(day.solar.day, 9);
  assert.equal(day.lunar.isPuranmashi, true);
  assert.equal(day.lunar.paksh, 'Sudhi');
  assert.equal(day.lunar.pakshDay, 15);
  assert.equal(day.lunar.lunarMonthEn, 'Katak');
  assert.equal(day.events.length, 1);
  assert.match(day.events[0].titleEn, /557th Parkash Purab.*Guru Nanak Dev Ji/i);
  assert.ok(day.events[0].citations.length >= 2);
});

test('Saturday Nov 21, 2026 resolves to 6 Maghar 2083 with exact 3-day countdown to Katak Puranmashi', () => {
  const day = getJantriDay('2026-11-21');
  assert.equal(day.solar.sambat, 2083);
  assert.equal(day.solar.monthMeta.nameEn, 'Maghar');
  assert.equal(day.solar.day, 6);
  assert.equal(day.lunar.paksh, 'Sudhi');

  const milestones = getNextMilestones('2026-11-21');
  assert.ok(milestones.puranmashi);
  assert.equal(milestones.puranmashi.isoDate, '2026-11-24');
  assert.equal(milestones.puranmashi.daysRemaining, 3);
  assert.equal(milestones.puranmashi.titleEn, 'Katak Puranmashi');

  assert.ok(milestones.sangrand);
  assert.equal(milestones.sangrand.isoDate, '2026-12-16');
  assert.equal(milestones.sangrand.titleEn, 'Poh Sangrand');

  assert.ok(milestones.masya);
  assert.equal(milestones.masya.titleEn, 'Maghar Masya');
});

test('Full Sambat 2084 spans 12 contiguous true Punjabi solar months (365 days, variable 29–32 day lengths)', () => {
  const s2084 = SOLAR_MONTH_SPANS.filter((s) => s.sambat === 2084);
  assert.equal(s2084.length, 12);
  assert.equal(s2084[0].monthId, 1); // Chet
  assert.equal(s2084[11].monthId, 12); // Phagun

  let totalDays = 0;
  const lengths = new Set<number>();
  for (let i = 0; i < s2084.length; i++) {
    const span = s2084[i];
    const computedLen = diffDaysIso(span.startDate, span.endDate) + 1;
    assert.equal(computedLen, span.days);
    assert.ok(span.days >= 29 && span.days <= 32);
    lengths.add(span.days);
    totalDays += span.days;
    if (i > 0) {
      assert.equal(addDaysIso(s2084[i - 1].endDate, 1), span.startDate);
    }
  }
  assert.equal(totalDays, 365);
  assert.ok(lengths.has(32), 'Harh 2084 should be 32 days (true sidereal solar length, not fixed Nanakshahi)');
  assert.ok(lengths.has(29), 'Maghar/Magh 2084 should include 29-day solar months');

  // Verify Sangrand on 1 Vaisakh 2084
  const vaisakhi = getBikramiSolarDate('2027-04-14');
  assert.equal(vaisakhi.isSangrand, true);
  assert.equal(vaisakhi.monthMeta.nameEn, 'Vaisakh');
  assert.equal(vaisakhi.day, 1);
  assert.equal(vaisakhi.sambat, 2084);
});

test('Punjabi Solar Month calendar grid aligns 1st Sangrand through last solar day cleanly on Sunday–Saturday rows', () => {
  const magharIdx = getSolarMonthSpanIndexForDate('2026-11-24');
  assert.equal(BROWSEABLE_SOLAR_SPANS[magharIdx].monthId, 9); // Maghar 2083
  const magharGrid = getSolarMonthCalendarGrid(magharIdx);
  assert.equal(magharGrid.length % 7, 0);
  assert.equal(magharGrid[0].weekdayIndex, 0);
  assert.equal(magharGrid[magharGrid.length - 1].weekdayIndex, 6);
  const inMonth = magharGrid.filter((d) => d.inCurrentGridMonth);
  assert.equal(inMonth.length, 30);
  assert.equal(inMonth[0].solar.day, 1);
  assert.equal(inMonth[0].solar.isSangrand, true);
  assert.equal(inMonth[0].isoDate, '2026-11-16');
  assert.equal(inMonth[29].solar.day, 30);
  assert.equal(inMonth[29].isoDate, '2026-12-15');

  // Verify 32-day Harh 2084 grid
  const harhIdx = BROWSEABLE_SOLAR_SPANS.findIndex((s) => s.sambat === 2084 && s.monthId === 4);
  const harhInMonth = getSolarMonthCalendarGrid(harhIdx).filter((d) => d.inCurrentGridMonth);
  assert.equal(harhInMonth.length, 32);
  assert.equal(harhInMonth[31].solar.day, 32);
});

test('Ashtami, Panchmi, Ekadashi, Puranmashi, Masya, and Sri Dasam Granth Bhadon Sudhi 8 colophon resolve accurately', () => {
  const chaupaiColophonDay = getJantriDay('2027-09-08');
  assert.equal(chaupaiColophonDay.solar.monthMeta.nameEn, 'Bhadon');
  assert.equal(chaupaiColophonDay.solar.day, 23);
  assert.equal(chaupaiColophonDay.lunar.lunarMonthEn, 'Bhadon');
  assert.equal(chaupaiColophonDay.lunar.paksh, 'Sudhi');
  assert.equal(chaupaiColophonDay.lunar.pakshDay, 8);
  assert.equal(chaupaiColophonDay.lunar.isAshtami, true);
  assert.equal(chaupaiColophonDay.lunar.isSpecialLunar, true);
  assert.ok(chaupaiColophonDay.events.some((e) => e.id === '2084-dasam-granth-chaupai-colophon'));

  // Count special lunar days across a lunar month
  let panchmiCount = 0;
  let ashtamiCount = 0;
  let ekadashiCount = 0;
  let cursor = '2026-11-16';
  for (let i = 0; i < 30; i++) {
    const d = getJantriDay(cursor);
    if (d.lunar.isPanchmi) panchmiCount++;
    if (d.lunar.isAshtami) ashtamiCount++;
    if (d.lunar.isEkadashi) ekadashiCount++;
    cursor = addDaysIso(cursor, 1);
  }
  assert.ok(panchmiCount >= 1 && ashtamiCount >= 1 && ekadashiCount >= 1);
});

test('Gregorian-to-Bikrami lookup validates dates and returns exact Puratan conversion', () => {
  const okRes = lookupGregorianToBikrami('2026-11-24');
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.day.solar.day, 9);
    assert.equal(okRes.day.solar.monthMeta.nameEn, 'Maghar');
    assert.equal(okRes.day.lunar.isPuranmashi, true);
  }

  const ok2030 = lookupGregorianToBikrami('2030-04-14');
  assert.equal(ok2030.ok, true);
  if (ok2030.ok) {
    assert.equal(ok2030.day.solar.sambat, 2087);
    assert.equal(ok2030.day.solar.monthMeta.nameEn, 'Vaisakh');
    assert.equal(ok2030.day.solar.day, 1);
  }

  const outOfRange = lookupGregorianToBikrami('1800-01-01');
  assert.equal(outOfRange.ok, false);

  const invalid = lookupGregorianToBikrami('not-a-date');
  assert.equal(invalid.ok, false);
});

test('Unified directory observances include all 7 categories (including Barsis) across Sambat 2083–2084', () => {
  const all = getAllDirectoryObservances();
  const categories = new Set(all.map((o) => o.category));
  assert.ok(categories.has('gurpurab'));
  assert.ok(categories.has('shaheedi'));
  assert.ok(categories.has('khalsa'));
  assert.ok(categories.has('barsi'));
  assert.ok(categories.has('sangrand'));
  assert.ok(categories.has('puranmashi'));
  assert.ok(categories.has('masya'));
  assert.ok(all.length > 90);

  const barsis = all.filter((o) => o.category === 'barsi');
  assert.ok(barsis.length >= 13, `Expected at least 13 Barsis/Mahapurakh entries, got ${barsis.length}`);

  const uniqueIds = new Set(all.map((o) => o.id));
  assert.equal(uniqueIds.size, all.length, 'Every directory observance must have a unique id');
  for (let i = 1; i < all.length; i++) {
    assert.ok(all[i].date >= all[i - 1].date, `Directory out of chronological order at index ${i}`);
  }
});

test('Every lunar cycle across Nov 2026 – Feb 2028 produces distinct Puranmashi and Masya markers', () => {
  let puranmashiCount = 0;
  let masyaCount = 0;
  let cursor = '2026-11-01';
  while (cursor <= '2028-02-29') {
    const day = getJantriDay(cursor);
    if (day.lunar.isPuranmashi) puranmashiCount++;
    if (day.lunar.isMasya) masyaCount++;
    cursor = addDaysIso(cursor, 1);
  }
  assert.ok(puranmashiCount >= 15 && puranmashiCount <= 17, `Expected 15-17 Puranmashis, got ${puranmashiCount}`);
  assert.ok(masyaCount >= 15 && masyaCount <= 17, `Expected 15-17 Masyas, got ${masyaCount}`);
});

test('Gregorian monthly calendar grid returns complete Sunday-to-Saturday weeks and Gurmukhi numeral conversion works', () => {
  const grid = getMonthCalendarGrid(2026, 10); // Nov 2026
  assert.equal(grid.length % 7, 0);
  assert.equal(grid[0].weekdayIndex, 0);
  assert.equal(grid[grid.length - 1].weekdayIndex, 6);
  assert.equal(toGurmukhiNumerals(2083), '੨੦੮੩');
  assert.equal(toGurmukhiNumerals('9 Maghar'), '੯ Maghar');
});

test('Dual-time formatting and live clock convert Sri Anandpur Sahib (IST) alongside external browser timezone', () => {
  const dual = formatDualTime('2026-11-24T14:55:00Z', 'America/Los_Angeles');
  assert.equal(dual.isSameZone, false);
  assert.match(dual.amritsarTime, /8:25|08:25/i);
  assert.match(dual.localTime, /6:55|06:55/i);

  const live = formatLiveClockSnapshot(new Date('2026-11-24T14:55:42Z'), 'America/Los_Angeles');
  assert.equal(live.isSameZone, false);
  assert.match(live.anandpurTime, /8:25:42|08:25:42/i);
  assert.match(live.localTime, /6:55:42|06:55:42/i);
  assert.match(live.localTimeZoneLabel, /Los Angeles/i);
});

test('RFC 5545 .ics export supports selective mode AND full 365-day daily Bikrami + combined Purab mode', () => {
  const selective = generateJantriIcs({
    includeDaily: false,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    sambatScope: 'all',
    language: 'bi',
  });
  assert.ok(selective.eventCount > 75);
  assert.ok(selective.content.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(selective.content.includes('END:VCALENDAR\r\n'));
  assert.ok(selective.content.includes('557th Parkash Purab'));
  assert.ok(selective.content.includes('DTSTART;VALUE=DATE:20261124'));
  assert.ok(selective.content.includes('Sri Anandpur Sahib IST'));

  // Full daily mode: Sambat 2082 = 365 days, Sambat 2083 = 366 days, Sambat 2084 = 365 days, All = 1096 days
  const daily2082 = generateJantriIcs({
    includeDaily: true,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    sambatScope: '2082',
    language: 'en',
  });
  assert.equal(daily2082.eventCount, 365);
  assert.ok(daily2082.content.includes('556th Parkash Guru Nanak Ji'));

  const daily2084 = generateJantriIcs({
    includeDaily: true,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    sambatScope: '2084',
    language: 'en',
  });
  assert.equal(daily2084.eventCount, 365);

  const daily2083 = generateJantriIcs({
    includeDaily: true,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    sambatScope: '2083',
    language: 'en',
  });
  assert.equal(daily2083.eventCount, 366);
  assert.ok(
    daily2083.content.includes(
      'SUMMARY:9 Maghar 2083 · Katak Puranmashi — 557th Parkash Sri Guru Nanak Dev Ji',
    ),
    'Daily mode should merge same-day Purab into the single daily VEVENT SUMMARY',
  );
  assert.ok(daily2083.content.includes('https://calendar.tatkhalsa.in/'));

  const dailyAll = generateJantriIcs({
    includeDaily: true,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    sambatScope: 'all',
    language: 'en',
  });
  assert.equal(dailyAll.eventCount, 1096);

  const single = generateSingleDayIcs('2026-11-24', 'Katak Puranmashi', '9 Maghar, Sambat 2083');
  assert.ok(single.includes('BEGIN:VEVENT'));
  assert.ok(single.includes('SUMMARY:Katak Puranmashi'));
});

test('All 12 months have complete Barah Maha Majh pauris and https://pothi.tatkhalsa.in/ links', () => {
  assert.equal(POTHI_BARAH_MAHA_URL, 'https://pothi.tatkhalsa.in/');
  for (const month of BIKRAMI_MONTHS) {
    assert.equal(
      month.pothiUrl,
      'https://pothi.tatkhalsa.in/',
      `Expected https://pothi.tatkhalsa.in/ for ${month.nameEn}, got ${month.pothiUrl}`,
    );
    const pauri = BARAH_MAHA_PAURIS[month.key];
    assert.ok(pauri, `Missing Barah Maha pauri for ${month.key}`);
    assert.ok(pauri.pauriPa.length >= 9, `Expected >= 9 Gurmukhi lines for ${month.key}`);
    assert.equal(pauri.pauriPa.length, pauri.pauriEn.length, `Line count mismatch for ${month.key}`);
  }
  const linkedEvents = HISTORICAL_EVENTS.filter((e) => Boolean(e.pothiUrl));
  assert.ok(linkedEvents.length >= 8);
  for (const ev of linkedEvents) {
    assert.ok(
      ev.pothiUrl!.startsWith(`${POTHI_BASE_URL}/`),
      `Event ${ev.id} should point to pothi.tatkhalsa.in: ${ev.pothiUrl}`,
    );
  }
});

test('Expanded Sambat 2083 Purabs, Shaheedi Divases, and Barsis resolve on verified solar & lunar dates', () => {
  const uniqueEventIds = new Set(HISTORICAL_EVENTS.map((e) => e.id));
  assert.equal(uniqueEventIds.size, HISTORICAL_EVENTS.length, 'All historical event IDs must be unique');

  const babaDeepSinghShaheedi = getJantriDay('2026-11-15');
  assert.equal(babaDeepSinghShaheedi.solar.day, 30);
  assert.equal(babaDeepSinghShaheedi.solar.monthMeta.nameEn, 'Katak');
  assert.ok(babaDeepSinghShaheedi.events.some((e) => e.id === '2083-shaheedi-baba-deep-singh-ji'));

  const kaviSantokhSingh = getJantriDay('2026-11-05');
  assert.ok(kaviSantokhSingh.events.some((e) => e.id === '2083-barsi-mahakavi-bhai-santokh-singh'));

  const basantDay = getJantriDay('2027-02-11');
  assert.equal(basantDay.lunar.isPanchmi, true);
  assert.ok(basantDay.events.some((e) => e.id === '2083-basant-panchmi'));
  assert.ok(basantDay.events.some((e) => e.id === '2083-janam-sahibzada-baba-ajit-singh-ji'));

  const sakaNankana = getJantriDay('2027-02-21');
  assert.ok(sakaNankana.events.some((e) => e.id === '2083-saka-sri-nankana-sahib'));
});

test('App state persistence defaults Sangrands and Purabs to current Sambat 2083, round-trips all fields, and recovers cleanly from corrupt JSON', () => {
  const defaults = createDefaultPersistedState('2026-11-27', 2083, 9, 2026, 10);
  assert.equal(defaults.sangrandYear, 2083);
  assert.equal(defaults.directorySambat, '2083');
  assert.equal(defaults.activeView, 'jantri');
  assert.equal(defaults.drawerDateIso, null);

  const saved = JSON.stringify({
    activeView: 'sangrands',
    lang: 'pa',
    gridMode: 'gregorian',
    activeSambat: 2084,
    activeMonthId: 2,
    viewYear: 2027,
    viewMonth0: 3,
    selectedIso: '2027-04-14',
    drawerDateIso: '2026-11-24',
    activeFilter: 'barsi',
    sangrandYear: 2084,
    directoryQuery: 'Nanak',
    directoryCategory: 'gurpurab',
    directorySambat: '2083',
    directoryUpcomingOnly: true,
    lookupInput: '2027-04-14',
  });
  const restoredFresh = parsePersistedState(saved, defaults, null, null, null, '2026-11-27');
  assert.equal(restoredFresh.activeView, 'sangrands');
  assert.equal(restoredFresh.lang, 'pa');
  assert.equal(restoredFresh.gridMode, 'gregorian');
  // Fresh visit without sessionNavRaw always opens on today's Desi month
  assert.equal(restoredFresh.activeSambat, defaults.activeSambat);
  assert.equal(restoredFresh.activeMonthId, defaults.activeMonthId);
  assert.equal(restoredFresh.viewYear, defaults.viewYear);
  assert.equal(restoredFresh.viewMonth0, defaults.viewMonth0);
  assert.equal(restoredFresh.drawerDateIso, '2026-11-24');
  assert.equal(restoredFresh.sangrandYear, 2084);
  assert.equal(restoredFresh.directoryQuery, 'Nanak');
  assert.equal(restoredFresh.directoryCategory, 'gurpurab');
  assert.equal(restoredFresh.directorySambat, '2083');
  assert.equal(restoredFresh.directoryUpcomingOnly, true);
  assert.equal(restoredFresh.lookupInput, '2027-04-14');

  // Explicit navigation within the current session restores activeSambat/activeMonthId/viewYear/viewMonth0
  const restoredSession = parsePersistedState(
    saved,
    defaults,
    null,
    null,
    JSON.stringify({activeSambat: 2087, activeMonthId: 2, viewYear: 2030, viewMonth0: 3}),
    '2026-11-27',
  );
  assert.equal(restoredSession.activeSambat, 2087);
  assert.equal(restoredSession.activeMonthId, 2);
  assert.equal(restoredSession.viewYear, 2030);
  assert.equal(restoredSession.viewMonth0, 3);

  // 'print' view is never restored across reloads — always resets to 'jantri'
  const restoredPrint = parsePersistedState(JSON.stringify({activeView: 'print'}), defaults);
  assert.equal(restoredPrint.activeView, 'jantri');

  // Corrupt JSON and invalid ranges fall back safely to defaults (preserving legacy lang if valid)
  const recovered = parsePersistedState('{broken json', defaults, 'bi');
  assert.equal(recovered.lang, 'bi');
  assert.equal(recovered.activeView, 'jantri');
  assert.equal(recovered.sangrandYear, 2083);

  const sanitized = parsePersistedState(
    JSON.stringify({
      activeView: 'unknown',
      sangrandYear: 1800,
      drawerDateIso: '2999-01-01',
    }),
    defaults,
    null,
    null,
    JSON.stringify({activeSambat: 9999, activeMonthId: 99, viewYear: 1800, viewMonth0: 99}),
    '2026-11-27',
  );
  assert.equal(sanitized.activeView, 'jantri');
  assert.equal(sanitized.sangrandYear, 2083);
  assert.equal(sanitized.activeSambat, 2083);
  assert.equal(sanitized.activeMonthId, 9);
  assert.equal(sanitized.drawerDateIso, null);
});

test('Every historical citation across Sambat 2082–2084 routes strictly to pothi.tatkhalsa.in with zero third-party scriptural links', () => {
  let totalChecked = 0;
  for (const ev of HISTORICAL_EVENTS) {
    assert.ok(ev.citations.length > 0, `Event ${ev.id} has no citations`);
    for (const cit of ev.citations) {
      const reader = resolveCitationReader(cit, ev);
      totalChecked++;
      assert.ok(reader.headingEn.length > 5, `Empty headingEn for ${ev.id}`);
      assert.ok(reader.gurmukhiLines.length >= 1, `Missing Gurmukhi lines for ${ev.id}`);
      assert.ok(reader.translationEn.length > 25, `Missing English translation for ${ev.id}`);
      assert.ok(
        reader.exactGranthUrl.startsWith('https://pothi.tatkhalsa.in'),
        `Non-pothi exactGranthUrl for ${ev.id}: ${reader.exactGranthUrl}`,
      );
      assert.ok(
        !reader.exactGranthUrl.includes('searchgurbani') &&
          !reader.exactGranthUrl.includes('archive.org'),
        `Third-party URL leaked for ${ev.id}: ${reader.exactGranthUrl}`,
      );
      if (cit.pothiUrl) {
        assert.ok(
          cit.pothiUrl.startsWith('https://pothi.tatkhalsa.in'),
          `Non-pothi citation pothiUrl for ${ev.id}: ${cit.pothiUrl}`,
        );
      }
    }
  }
  assert.ok(totalChecked >= 200, `Expected >= 200 citations verified, got ${totalChecked}`);

  // Spot-check Bandi Chhor citations (Suraj Prakash Raas 5 + Bhai Gurdas Vaar 19 Pauri 6)
  const bandiChhor = HISTORICAL_EVENTS.find((e) => e.id === '2083-bandi-chhor-divas')!;
  const surajReader = resolveCitationReader(bandiChhor.citations[0], bandiChhor);
  assert.match(surajReader.headingEn, /Raas 5, Ansu 26–32/i);
  assert.ok(surajReader.gurmukhiLines.length >= 4);
  assert.ok(surajReader.exactGranthUrl.startsWith('https://pothi.tatkhalsa.in'));

  const gurdasReader = resolveCitationReader(bandiChhor.citations[1], bandiChhor);
  assert.ok(gurdasReader.exactGranthUrl.startsWith('https://pothi.tatkhalsa.in'));
  assert.ok(gurdasReader.gurmukhiLines.length >= 6);
});

test('Theme (parchment/surmai/kesri) and 1-day-before reminder toggle persist and sanitize safely', () => {
  const defaults = createDefaultPersistedState('2026-11-22', 2083, 9, 2026, 10);
  assert.equal(defaults.theme, 'parchment');
  assert.equal(defaults.remindersEnabled, false);
  assert.equal(defaults.lang, 'en');

  const restored = parsePersistedState(
    JSON.stringify({theme: 'surmai', remindersEnabled: true, lang: 'pa'}),
    defaults,
  );
  assert.equal(restored.theme, 'surmai');
  assert.equal(restored.remindersEnabled, true);
  assert.equal(restored.lang, 'pa');

  const kesri = parsePersistedState(
    JSON.stringify({theme: 'kesri', remindersEnabled: false}),
    defaults,
  );
  assert.equal(kesri.theme, 'kesri');

  const invalid = parsePersistedState(
    JSON.stringify({theme: 'neon-invalid', remindersEnabled: 'yes'}),
    defaults,
    null,
    'surmai',
  );
  assert.equal(invalid.theme, 'surmai');
  assert.equal(invalid.remindersEnabled, false);
});

test('buildDailyShareText formats clean bilingual daily summary for WhatsApp / Instagram', () => {
  const gurpurabDay = getJantriDay('2026-11-24', true);
  const text = buildDailyShareText(gurpurabDay, [
    {
      id: 'pd-1',
      title: 'Mata Ji Janam Din',
      kind: 'janam-din',
      monthId: 9,
      day: 9,
      createdAt: '2026-11-22T00:00:00Z',
    },
  ]);

  assert.match(text, /9 Maghar, Sambat 2083/);
  assert.match(text, /੯ ਮੱਘਰ, ਸੰਮਤ ੨੦੮੩/);
  assert.match(text, /Katak Puranmashi \(Full Moon\)/);
  assert.match(text, /557th Parkash Purab/i);
  assert.match(text, /Mata Ji Janam Din — Janam Din \(Birthday\)/);
  assert.ok(text.includes(JANTRI_SHARE_URL));
});

test('Personal Desi Dates parse, resolve across Sambat 2083–2084, and export cleanly to .ics', () => {
  assert.equal(getMaxDaysForBikramiMonth(4), 32); // Harh
  assert.equal(getMaxDaysForBikramiMonth(9), 30); // Maghar

  const parsed = parsePersonalDates(
    JSON.stringify([
      {
        id: 'pd-1',
        title: 'Mata Ji Janam Din',
        kind: 'janam-din',
        monthId: 9,
        day: 9,
        notes: 'Sri Sukhmani Sahib Path',
        createdAt: '2026-11-22T00:00:00Z',
      },
      {id: 'bad', title: '', kind: 'janam-din', monthId: 99, day: 50},
    ]),
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Mata Ji Janam Din');

  const matched = getPersonalDatesForSolarDay(parsed, 9, 9);
  assert.equal(matched.length, 1);

  const occurrences = resolveGregorianOccurrencesForPersonalDate(parsed[0]);
  assert.equal(occurrences.length, 3); // Sambat 2082 (2025-11-24), Sambat 2083 (2026-11-24), Sambat 2084 (2027-11-24)
  assert.equal(occurrences[0].isoDate, '2025-11-24');
  assert.equal(occurrences[0].sambat, 2082);
  assert.equal(occurrences[1].isoDate, '2026-11-24');
  assert.equal(occurrences[1].sambat, 2083);

  const nextOcc = resolveNextOccurrenceForPersonalDate(parsed[0], '2026-11-22');
  assert.ok(nextOcc);
  assert.equal(nextOcc.isoDate, '2026-11-24');

  // Verify selective & daily .ics exports include personal dates
  const selectiveWithPersonal = generateJantriIcs({
    includeDaily: false,
    includeSangrands: false,
    includePuranmashi: false,
    includeMasya: false,
    includeGurpurabs: false,
    includeShaheedi: false,
    includeKhalsa: false,
    includeBarsis: false,
    includePersonalDates: true,
    personalDates: parsed,
    sambatScope: 'all',
    language: 'en',
  });
  assert.equal(selectiveWithPersonal.eventCount, 3);
  assert.ok(selectiveWithPersonal.content.includes('Mata Ji Janam Din'));
  assert.ok(selectiveWithPersonal.content.includes('DTSTART;VALUE=DATE:20261124'));

  const dailyWithPersonal = generateJantriIcs({
    includeDaily: true,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    includePersonalDates: true,
    personalDates: parsed,
    sambatScope: '2083',
    language: 'en',
  });
  assert.equal(dailyWithPersonal.eventCount, 366);
  assert.ok(dailyWithPersonal.content.includes('Mata Ji Janam Din'));
});

test('1-day-before Purab reminder engine detects tomorrow Sangrand, Puranmashi, Gurpurab & Personal Desi Dates', () => {
  // On 2026-11-23, tomorrow is 2026-11-24: Katak Puranmashi + 557th Parkash Sri Guru Nanak Dev Ji
  const summary = getTomorrowObservances(
    '2026-11-23',
    [
      {
        id: 'pd-1',
        title: 'Mata Ji Janam Din',
        kind: 'janam-din',
        monthId: 9,
        day: 9,
        createdAt: '2026-11-22T00:00:00Z',
      },
    ],
    getEventsForDate,
  );
  assert.equal(summary.tomorrowIso, '2026-11-24');
  assert.equal(summary.hasReminderItems, true);
  assert.ok(summary.items.some((i) => i.kind === 'puranmashi'));
  assert.ok(summary.items.some((i) => i.kind === 'purab'));
  assert.ok(summary.items.some((i) => i.kind === 'personal'));
  assert.match(summary.bodyEn, /Katak Puranmashi \(Full Moon\)/);
  assert.match(summary.bodyEn, /Mata Ji Janam Din/);

  // Deduplication check
  assert.equal(shouldDispatchReminderForDate(null, '2026-11-24'), true);
  assert.equal(shouldDispatchReminderForDate('2026-11-23', '2026-11-24'), true);
  assert.equal(shouldDispatchReminderForDate('2026-11-24', '2026-11-24'), false);

  // On 2026-12-15, tomorrow is 2026-12-16: Poh Sangrand
  const sangrandEve = getTomorrowObservances('2026-12-15');
  assert.equal(sangrandEve.hasReminderItems, true);
  assert.ok(sangrandEve.items.some((i) => i.kind === 'sangrand'));

  // On 2026-12-27, tomorrow is 2026-12-28 (eager Poh 2083 window): Chhote Sahibzade Shaheedi
  const eagerPohEve = getTomorrowObservances('2026-12-27');
  assert.equal(eagerPohEve.hasReminderItems, true);
  assert.ok(eagerPohEve.items.some((i) => i.kind === 'purab'));
});

test('Expanded Panthic dataset includes all 15 Bhagats, 11 Bhatts, Gursikh Bani-kars, Guru Ghar families, Panj Pyare & Khalsa Shaheeds', () => {
  const all = getAllDirectoryObservances();
  const searchableBlob = all
    .map((o) => `${o.titleEn} ${o.summaryEn} ${o.ruleEn} ${o.sourceSearchText}`)
    .join('\n')
    .toLowerCase();

  // All 15 Bhagat Sahibaan
  const fifteenBhagats = [
    'kabir',
    'namdev',
    'ravidas',
    'dhanna',
    'sheikh farid',
    'trilochan',
    'beni',
    'jaidev',
    'bhikhan',
    'sain',
    'pipa',
    'sadhna',
    'ramanand',
    'parmanand',
    'surdas',
  ];
  for (const name of fifteenBhagats) {
    assert.ok(searchableBlob.includes(name), `Missing Bhagat in directory: ${name}`);
  }

  // All 11 Bhatt Sahibaan
  const elevenBhatts = [
    'kalh',
    'jalap',
    'kirat',
    'bhikha',
    'salh',
    'bhalh',
    'nalh',
    'gayand',
    'mathura',
    'balh',
    'harbans',
  ];
  for (const name of elevenBhatts) {
    assert.ok(searchableBlob.includes(name), `Missing Bhatt in directory: ${name}`);
  }

  // 4 Gursikh Bani-kars & Bhai Gurdas Ji
  for (const name of ['bhai mardana', 'baba sundar', 'bhai satta', 'bhai balwand', 'bhai gurdas']) {
    assert.ok(searchableBlob.includes(name), `Missing Gursikh Bani-kar: ${name}`);
  }

  // Guru Ghar families & Sahibzade
  const guruGharFigures = [
    'baba sri chand',
    'baba lakhmi das',
    'bebe nanaki',
    'mata sulakhni',
    'mata khivi',
    'baba dasu',
    'baba datu',
    'bibi amro',
    'bibi anokhi',
    'mata mansa devi',
    'baba mohan',
    'baba mohri',
    'bibi dani',
    'bibi bhani',
    'mata ganga',
    'baba gurditta',
    'bibi viro',
    'baba ani rai',
    'baba suraj mal',
    'baba atal',
    'baba ajit singh',
    'baba jujhar singh',
    'baba zorawar singh',
    'baba fateh singh',
    'mata gujri',
    'mata jito',
    'mata sundri',
    'mata sahib kaur',
  ];
  for (const name of guruGharFigures) {
    assert.ok(searchableBlob.includes(name), `Missing Guru Ghar figure: ${name}`);
  }

  // Panj Pyare & Classic Gursikhs / Khalsa Shaheeds / Shaheedi Hafta
  const gursikhsAndShaheeds = [
    'bhai daya singh',
    'bhai dharam singh',
    'bhai himmat singh',
    'bhai mohkam singh',
    'bhai sahib singh',
    'baba budha',
    'bhai mati das',
    'bhai sati das',
    'bhai dayala',
    'bhai mani singh',
    'bhai taru singh',
    'baba deep singh',
    'bhai bachittar singh',
    'bhai uday singh',
    'bhai kanhaiya',
    'baba banda singh bahadur',
    'akali baba phula singh',
    'hari singh nalwa',
    'baba baghel singh',
    'jassa singh ahluwalia',
    'maharaja ranjit singh',
    'qila chhodna',
    'sarsa nadi',
  ];
  for (const name of gursikhsAndShaheeds) {
    assert.ok(searchableBlob.includes(name), `Missing Gursikh/Shaheed: ${name}`);
  }

  // Verify subGroup filter coverage
  const guruGharCount = all.filter((o) => o.subGroups?.includes('guru-ghar')).length;
  const bhagatBhattCount = all.filter((o) => o.subGroups?.includes('bhagat-bhatt')).length;
  const gursikhCount = all.filter((o) => o.subGroups?.includes('gursikh')).length;
  assert.ok(guruGharCount >= 18, `Expected >= 18 Guru Ghar observances, got ${guruGharCount}`);
  assert.ok(bhagatBhattCount >= 12, `Expected >= 12 Bhagats & Bhatts observances, got ${bhagatBhattCount}`);
  assert.ok(gursikhCount >= 22, `Expected >= 22 Gursikhs & Panj Pyare observances, got ${gursikhCount}`);

  // Verify persistence & legacy migration of new directory filter keys
  const defaults = createDefaultPersistedState('2026-11-22', 2083, 9, 2026, 10);
  assert.equal(
    parsePersistedState(JSON.stringify({directoryCategory: 'bhagat-bhatt'}), defaults).directoryCategory,
    'bhagat-bhatt',
  );
  assert.equal(
    parsePersistedState(JSON.stringify({directoryCategory: 'guru-ghar'}), defaults).directoryCategory,
    'guru-ghar',
  );
  assert.equal(
    parsePersistedState(JSON.stringify({directoryCategory: 'puranmashi'}), defaults).directoryCategory,
    'sangrand-tithi',
  );
  assert.equal(
    parsePersistedState(JSON.stringify({sangrandYear: 2082, directorySambat: '2082'}), defaults)
      .sangrandYear,
    2082,
  );
});

test('Full Sambat 2082 (365 days) and Complete Sambat 2083 (366 days) are contiguous with verified Puratan dates', () => {
  const s2082 = SOLAR_MONTH_SPANS.filter((s) => s.sambat === 2082);
  const s2083 = SOLAR_MONTH_SPANS.filter((s) => s.sambat === 2083);
  assert.equal(s2082.length, 12);
  assert.equal(s2083.length, 12);
  assert.equal(BROWSEABLE_SOLAR_SPANS.length, 36);

  let days2082 = 0;
  for (let i = 0; i < s2082.length; i++) {
    assert.equal(diffDaysIso(s2082[i].startDate, s2082[i].endDate) + 1, s2082[i].days);
    days2082 += s2082[i].days;
    if (i > 0) assert.equal(addDaysIso(s2082[i - 1].endDate, 1), s2082[i].startDate);
  }
  assert.equal(days2082, 365);

  let days2083 = 0;
  for (let i = 0; i < s2083.length; i++) {
    assert.equal(diffDaysIso(s2083[i].startDate, s2083[i].endDate) + 1, s2083[i].days);
    days2083 += s2083[i].days;
    if (i > 0) assert.equal(addDaysIso(s2083[i - 1].endDate, 1), s2083[i].startDate);
  }
  assert.equal(days2083, 366);
  assert.equal(addDaysIso(s2082[11].endDate, 1), s2083[0].startDate);

  // Verify 556th Parkash Purab of Sri Guru Nanak Dev Ji (5 Nov 2025)
  const parkash556 = getJantriDay('2025-11-05');
  assert.equal(parkash556.solar.sambat, 2082);
  assert.equal(parkash556.solar.monthMeta.nameEn, 'Katak');
  assert.equal(parkash556.solar.day, 20);
  assert.equal(parkash556.lunar.isPuranmashi, true);
  assert.ok(parkash556.events.some((e) => e.id === '2082-parkash-guru-nanak-dev-556'));

  // Verify 350th Shaheedi Divas of Sri Guru Tegh Bahadur Ji (25 Nov 2025)
  const shaheedi350 = getJantriDay('2025-11-25');
  assert.equal(shaheedi350.solar.sambat, 2082);
  assert.equal(shaheedi350.lunar.paksh, 'Sudhi');
  assert.equal(shaheedi350.lunar.pakshDay, 5);
  assert.ok(shaheedi350.events.some((e) => e.id === '2082-shaheedi-guru-tegh-bahadur-350'));

  // Verify Sambat 2083 Vaisakhi (14 Apr 2026) and Shuddh Jeth Sudhi 4 Shaheedi Guru Arjan Dev Ji (18 Jun 2026)
  const vaisakhi2083 = getJantriDay('2026-04-14');
  assert.equal(vaisakhi2083.solar.isSangrand, true);
  assert.equal(vaisakhi2083.solar.monthMeta.nameEn, 'Vaisakh');
  assert.equal(vaisakhi2083.solar.sambat, 2083);
  assert.ok(vaisakhi2083.events.some((e) => e.id === '2083-vaisakhi-khalsa-sajna'));

  const guruArjan2083 = getJantriDay('2026-06-18');
  assert.equal(guruArjan2083.solar.sambat, 2083);
  assert.equal(guruArjan2083.lunar.paksh, 'Sudhi');
  assert.equal(guruArjan2083.lunar.pakshDay, 4);
  assert.ok(guruArjan2083.events.some((e) => e.id === '2083-shaheedi-guru-arjan-dev'));

  // Verify Gregorian lookup accepts 2025-11-05
  const lookup2082 = lookupGregorianToBikrami('2025-11-05');
  assert.equal(lookup2082.ok, true);
});

test('Sambat 2082, 2083, and 2084 achieve full category, subGroup, and unique-ID observance parity', () => {
  const seenIds = new Set<string>();
  for (const ev of HISTORICAL_EVENTS) {
    assert.ok(!seenIds.has(ev.id), `Duplicate HISTORICAL_EVENTS id: ${ev.id}`);
    seenIds.add(ev.id);
    const solar = getBikramiSolarDate(ev.date);
    const isAdhikLunarPhagunSpillover =
      ev.calendarType === 'lunar_tithi' &&
      ev.sambat === solar.sambat - 1 &&
      solar.monthMeta.id === 1 &&
      /Lunar Phagun/i.test(ev.tithiRuleEn ?? '');
    if (!isAdhikLunarPhagunSpillover) {
      assert.equal(
        solar.sambat,
        ev.sambat,
        `Event ${ev.id} (${ev.date}) belongs to solar Sambat ${solar.sambat}, not ${ev.sambat}`,
      );
    }
  }

  for (const sambat of [2082, 2083, 2084] as const) {
    const yearEvents = HISTORICAL_EVENTS.filter((e) => e.sambat === sambat);
    assert.ok(yearEvents.length >= 65, `Sambat ${sambat} has only ${yearEvents.length} events`);
    for (const cat of ['gurpurab', 'shaheedi', 'khalsa', 'barsi'] as const) {
      const catCount = yearEvents.filter((e) => e.category === cat).length;
      assert.ok(catCount >= 5, `Sambat ${sambat} missing category ${cat} (got ${catCount})`);
    }
    for (const sub of ['guru-ghar', 'bhagat-bhatt', 'gursikh'] as const) {
      const subCount = yearEvents.filter((e) => e.subGroups?.includes(sub)).length;
      assert.ok(subCount >= 10, `Sambat ${sambat} missing subGroup ${sub} (got ${subCount})`);
    }
    // Verify Shaheedi Hafta (6–13 Poh) and Bhagat/Bhatt/Panj Pyare coverage in every year
    const blob = yearEvents
      .map((e) => `${e.titleEn} ${e.shortLabelEn} ${e.summaryEn}`)
      .join(' ')
      .toLowerCase();
    for (const required of [
      'bhagat kabir',
      'bhatt',
      'bhai daya singh',
      'qila chhodna',
      'sarsa',
      'chamkaur',
    ]) {
      assert.ok(blob.includes(required), `Sambat ${sambat} missing "${required}"`);
    }
  }

  // Full 2082–2084 daily ICS export spans exactly 1,096 days
  const allDaily = generateJantriIcs({
    includeDaily: true,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    includePersonalDates: false,
    sambatScope: 'all',
    language: 'en',
  });
  assert.equal(allDaily.eventCount, 1096);
});

test('Personal Desi Dates in .ics export sanitize CRLF, control characters, and RFC 5545 punctuation safely', () => {
  assert.equal(
    sanitizePersonalIcsField('Bebe Ji\r\nSUMMARY:INJECTED\u0007\tName'),
    'Bebe Ji SUMMARY:INJECTED Name',
  );

  const maliciousPersonal = [
    {
      id: 'pd-sec-1',
      title: 'Family Path\r\nBEGIN:VALARM\nTRIGGER:-PT5M;comma,slash\\end',
      kind: 'barsi' as const,
      monthId: 9,
      day: 9,
      notes: 'Line1\r\nACTION:DISPLAY\r\nDESCRIPTION:evil;note,with\\chars\u0000',
      createdAt: '2026-11-22T00:00:00Z',
    },
  ];

  for (const includeDaily of [false, true]) {
    const ics = generateJantriIcs({
      includeDaily,
      includeSangrands: false,
      includePuranmashi: false,
      includeMasya: false,
      includeGurpurabs: false,
      includeShaheedi: false,
      includeKhalsa: false,
      includeBarsis: false,
      includePersonalDates: true,
      personalDates: maliciousPersonal,
      sambatScope: '2083',
      language: 'en',
    });

    const lines = ics.content.split('\r\n');
    // No injected raw VCALENDAR property lines from user input
    assert.equal(lines.some((l) => l.startsWith('BEGIN:VALARM')), false);
    assert.equal(lines.some((l) => l.startsWith('ACTION:DISPLAY')), false);
    assert.equal(lines.some((l) => l.startsWith('TRIGGER:')), false);
    // Punctuation escaped properly inside SUMMARY/DESCRIPTION
    assert.ok(ics.content.includes('comma\\,slash\\\\end'));
    assert.ok(ics.content.includes('evil\\;note\\,with\\\\chars'));
  }
});

test('Live clock and dual-time formatters emit consistent uppercase AM/PM across IST and local zones', () => {
  const sampleDates = [
    new Date('2026-11-22T04:15:30Z'), // 09:45:30 AM IST, 11:15:30 PM EST (prev day)
    new Date('2026-11-22T15:05:09Z'), // 08:35:09 PM IST, 10:05:09 AM EST
  ];

  for (const dt of sampleDates) {
    const clock = formatLiveClockSnapshot(dt, 'America/New_York');
    assert.match(clock.anandpurTime, /^\d{2}:\d{2}:\d{2} (AM|PM)$/);
    assert.match(clock.localTime, /^\d{2}:\d{2}:\d{2} (AM|PM)$/);

    const dual = formatDualTime(dt.toISOString(), 'America/New_York');
    assert.match(dual.amritsarTime, /\b(AM|PM)$/);
    assert.match(dual.localTime, /\b(AM|PM)$/);
    assert.equal(/\b(am|pm)\b/.test(dual.amritsarTime), false);
    assert.equal(/\b(am|pm)\b/.test(dual.localTime), false);
  }
});

test('Precomputed Sambat 2082–2084 lunar table matches live astronomical calculation exactly', () => {
  const sampleDates = [
    '2025-03-14',
    '2025-11-05',
    '2026-04-14',
    '2026-11-24',
    '2027-04-14',
    '2027-09-08',
    '2028-02-29',
  ];
  for (const iso of sampleDates) {
    const tuple = PRECOMPUTED_LUNAR_2082_2084[iso];
    assert.ok(tuple, `Missing precomputed lunar tuple for ${iso}`);
    const decoded = decodeCompactLunarTuple(iso, tuple);
    const computed = computeLunarInfoForDate(iso);
    assert.equal(decoded.tithiNumber, computed.tithiNumber, `Tithi mismatch on ${iso}`);
    assert.equal(decoded.paksh, computed.paksh, `Paksh mismatch on ${iso}`);
    assert.equal(decoded.lunarMonthEn, computed.lunarMonthEn, `Lunar month mismatch on ${iso}`);
    assert.equal(decoded.isPuranmashi, computed.isPuranmashi, `Puranmashi mismatch on ${iso}`);
    assert.equal(decoded.isMasya, computed.isMasya, `Masya mismatch on ${iso}`);
  }
});

test('Perpetual engine computes full 2030 (Sambat 2087) solar months, dynamic Purab anniversaries, and .ics export', () => {
  const spans2087 = getSolarMonthSpansForSambat(2087);
  assert.equal(spans2087.length, 12);
  let totalDays = 0;
  for (let i = 0; i < spans2087.length; i++) {
    const span = spans2087[i];
    assert.equal(span.monthId, i + 1);
    assert.equal(diffDaysIso(span.startDate, span.endDate) + 1, span.days);
    assert.ok(span.days >= 29 && span.days <= 32);
    totalDays += span.days;
    if (i > 0) {
      assert.equal(addDaysIso(spans2087[i - 1].endDate, 1), span.startDate);
    }
  }
  assert.ok(totalDays === 365 || totalDays === 366, `Expected 365 or 366 days in Sambat 2087, got ${totalDays}`);

  // Vaisakhi 2030 = 1 Vaisakh, Sambat 2087 + 331st Khalsa Sajna Divas
  const vaisakhi2030 = getJantriDay('2030-04-14');
  assert.equal(vaisakhi2030.solar.sambat, 2087);
  assert.equal(vaisakhi2030.solar.monthId, 2);
  assert.equal(vaisakhi2030.solar.day, 1);
  assert.equal(vaisakhi2030.solar.isSangrand, true);
  assert.ok(
    vaisakhi2030.events.some((e) => /331st.*Khalsa Sajna/i.test(e.titleEn)),
    `Expected 331st Khalsa Sajna Divas on 2030-04-14, got: ${vaisakhi2030.events.map((e) => e.titleEn).join('; ')}`,
  );

  // Sambat 2087 directory includes 561st Parkash Sri Guru Nanak Dev Ji, Vadde & Chhote Sahibzade
  const dir2087 = getDirectoryObservancesForSambat(2087);
  assert.ok(dir2087.length >= 60, `Expected >= 60 directory observances in Sambat 2087, got ${dir2087.length}`);
  assert.ok(
    dir2087.some((o) => /561st.*Guru Nanak/i.test(o.titleEn)),
    'Expected 561st Parkash Purab of Sri Guru Nanak Dev Ji in Sambat 2087',
  );
  assert.ok(
    dir2087.some((o) => /Chamkaur|Ajit Singh/i.test(o.titleEn)),
    'Expected Vadde Sahibzade Shaheedi (8 Poh) in Sambat 2087',
  );
  assert.ok(
    dir2087.some((o) => /Zorawar|Fateh Singh|Sirhind/i.test(o.titleEn)),
    'Expected Chhote Sahibzade Shaheedi (13 Poh) in Sambat 2087',
  );

  // Perpetual .ics export for Sambat 2087
  const ics2087 = generateJantriIcs({
    includeDaily: false,
    includeSangrands: true,
    includePuranmashi: true,
    includeMasya: true,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    sambatScope: '2087',
    language: 'en',
  });
  assert.ok(ics2087.eventCount >= 55, `Expected >= 55 events in Sambat 2087 .ics, got ${ics2087.eventCount}`);
  assert.ok(ics2087.content.includes('331st') && ics2087.content.includes('561st'));
});

test('Daily auto-reset resets active date/month/drawer/Purabs Sambat when calendar day changes while keeping user preferences', () => {
  const defaultsToday = createDefaultPersistedState('2026-11-28', 2083, 9, 2026, 10);
  const yesterdaySaved = JSON.stringify({
    activeView: 'events',
    lang: 'pa',
    theme: 'surmai',
    remindersEnabled: true,
    gridMode: 'gregorian',
    selectedIso: '2026-10-05',
    drawerDateIso: '2026-10-05',
    sangrandYear: 2084,
    directorySambat: '2084',
    lookupInput: '2026-10-05',
  });
  const staleSession = JSON.stringify({
    activeSambat: 2084,
    activeMonthId: 2,
    viewYear: 2027,
    viewMonth0: 3,
  });

  const resetState = parsePersistedState(
    yesterdaySaved,
    defaultsToday,
    null,
    null,
    staleSession,
    '2026-11-27', // Previous calendar day triggers daily auto-reset!
  );
  // Date-specific state resets cleanly to today
  assert.equal(resetState.selectedIso, '2026-11-28');
  assert.equal(resetState.activeSambat, 2083);
  assert.equal(resetState.activeMonthId, 9);
  assert.equal(resetState.viewYear, 2026);
  assert.equal(resetState.viewMonth0, 10);
  assert.equal(resetState.drawerDateIso, null);
  assert.equal(resetState.directorySambat, '2083');
  assert.equal(resetState.lookupInput, '2026-11-28');
  // User preferences are preserved
  assert.equal(resetState.lang, 'pa');
  assert.equal(resetState.theme, 'surmai');
  assert.equal(resetState.remindersEnabled, true);
  assert.equal(resetState.gridMode, 'gregorian');
});

test('Static webcal .ics subscription feeds exist and are valid RFC 5545 calendars', () => {
  const obsPath = join(process.cwd(), 'public', 'feeds', 'puratan-jantri-observances.ics');
  const dailyPath = join(process.cwd(), 'public', 'feeds', 'puratan-jantri-daily.ics');
  assert.equal(existsSync(obsPath), true, 'Missing public/feeds/puratan-jantri-observances.ics');
  assert.equal(existsSync(dailyPath), true, 'Missing public/feeds/puratan-jantri-daily.ics');
  const obsContent = readFileSync(obsPath, 'utf8');
  const dailyContent = readFileSync(dailyPath, 'utf8');
  assert.ok(obsContent.startsWith('BEGIN:VCALENDAR\r\n') && obsContent.includes('END:VCALENDAR\r\n'));
  assert.ok(dailyContent.startsWith('BEGIN:VCALENDAR\r\n') && dailyContent.includes('END:VCALENDAR\r\n'));
  assert.ok(obsContent.includes('557th Parkash'));
});

test('Master Puratan Chronology Audit: all 8 Guru Gurgaddi/Joti Jot Purabs, Vaisakh Vadhi 7, calendarType discipline & orthography across 2082–2084 + 2087', () => {
  const requiredSlugs = [
    'parkash-guru-arjan-dev',
    'joti-jot-guru-angad-dev-gurgaddi-guru-amar-das',
    'joti-jot-guru-hargobind-gurgaddi-guru-har-rai',
    'joti-jot-guru-harkrishan-gurgaddi-guru-tegh-bahadur',
    'gurgaddi-guru-hargobind-sahib',
    'joti-jot-guru-ram-das-gurgaddi-guru-arjan-dev',
    'joti-jot-guru-amar-das-gurgaddi-guru-ram-das',
    'gurgaddi-guru-angad-dev',
    'joti-jot-guru-har-rai-gurgaddi-guru-harkrishan',
  ];

  const validCalTypes = new Set([
    'lunar_tithi',
    'solar_parvishta',
    'modern_gregorian',
    'commemorative_unrecorded',
  ]);

  // Verify verified 2082, 2083, 2084 and perpetual 2087 coverage
  for (const sambat of [2082, 2083, 2084, 2087] as const) {
    const dir = getDirectoryObservancesForSambat(sambat);
    const idSet = new Set(dir.map((o) => o.id));
    for (const slug of requiredSlugs) {
      assert.ok(
        idSet.has(`${sambat}-${slug}`),
        `Missing ${sambat}-${slug} in Sambat ${sambat} directory`,
      );
    }
    for (const item of dir) {
      assert.ok(validCalTypes.has(item.calendarType), `Invalid calendarType on ${item.id}`);
      const blob = `${item.titleEn} ${item.titlePa} ${item.ruleEn} ${item.rulePa} ${item.summaryEn} ${item.summaryPa}`;
      assert.equal(/ਜੋਤੀ ਜੋਤ([^ਿ]|$)/.test(blob), false, `Orthography regression (ਜੋਤੀ ਜੋਤ) in ${item.id}`);
      assert.equal(/\bGurgadhi\b/i.test(blob), false, `Spelling regression (Gurgadhi) in ${item.id}`);
    }
  }

  // Verify Fixed Gregorian events stay pinned to exact Gregorian calendar dates across 2082–2084 and 2087
  const fixedGregorianChecks: readonly [string, string][] = [
    ['10-30', 'saka-sri-panja-sahib'],
    ['10-31', 'shaheedi-bhai-beant-singh-ji'],
    ['12-05', 'janam-dr-bhai-vir-singh-ji'],
    ['01-01', 'shaheedi-jathedar-gurdev-singh-kaunke'],
    ['01-06', 'shaheedi-bhai-satwant-singh-kehar-singh'],
    ['02-21', 'saka-sri-nankana-sahib'],
    ['03-11', 'delhi-fateh'],
  ];
  for (const sambat of [2082, 2083, 2084, 2087] as const) {
    const dir = getDirectoryObservancesForSambat(sambat);
    for (const [mmdd, slugPart] of fixedGregorianChecks) {
      const match = dir.find((o) => o.id.includes(slugPart));
      assert.ok(match, `Missing fixed Gregorian event ${slugPart} in Sambat ${sambat}`);
      assert.equal(match.calendarType, 'modern_gregorian');
      assert.ok(match.date.endsWith(`-${mmdd}`), `${match.id} landed on ${match.date}, expected *-${mmdd}`);
      assert.equal(
        /\b(Sudhi|Vadhi|Puranmashi|Masya)\b/i.test(match.ruleEn),
        false,
        `Coincidental lunar tithi leaked into fixed Gregorian rule for ${match.id}: ${match.ruleEn}`,
      );
    }
  }

  // Verify ICS exporter omits "Tithi ends" on non-lunar events
  const selective = generateJantriIcs({
    includeDaily: false,
    includeSangrands: false,
    includePuranmashi: false,
    includeMasya: false,
    includeGurpurabs: true,
    includeShaheedi: true,
    includeKhalsa: true,
    includeBarsis: true,
    sambatScope: '2083',
    language: 'en',
  });
  const vevents = selective.content.split('BEGIN:VEVENT\r\n').slice(1);
  const panjaEvent = vevents.find((v) => v.includes('UID:event-2083-saka-sri-panja-sahib'));
  assert.ok(panjaEvent, 'Missing 2083-saka-sri-panja-sahib VEVENT');
  assert.equal(panjaEvent.includes('Tithi ends'), false);
  assert.ok(panjaEvent.includes('Fixed Gregorian Historical Date'));

  const chhoteEvent = vevents.find((v) => v.includes('UID:event-2083-chhote-sahibzade'));
  assert.ok(chhoteEvent, 'Missing 2083-chhote-sahibzade VEVENT');
  assert.equal(chhoteEvent.includes('Tithi ends'), false);
  assert.ok(chhoteEvent.includes('Fixed Desi Solar Parvishta'));
});

test('App renders default calendar synchronously and EventsDirectoryView / TabErrorBoundary / lazy chunk detection recover safely', () => {
  const appHtml = renderToString(React.createElement(App));
  assert.ok(appHtml.includes('id="main-content"'), 'App must render main landmark');
  assert.ok(appHtml.includes('ajj-da-din-heading'), 'Default TodayHero heading must render synchronously');
  assert.ok(appHtml.includes('monthly-jantri-heading'), 'Default MonthlyJantriGrid must render synchronously');
  assert.ok(appHtml.includes('calendar-grid-container'), 'Calendar grid container must render synchronously');

  const eventsHtml = renderToString(
    React.createElement(EventsDirectoryView, {
      todayIso: '2026-11-24',
      lang: 'en',
      query: '',
      onQueryChange: () => {},
      category: 'all',
      onCategoryChange: () => {},
      sambat: '2083',
      onSambatChange: () => {},
      upcomingOnly: false,
      onUpcomingOnlyChange: () => {},
      lookupInput: '2026-11-24',
      onLookupInputChange: () => {},
      onSelectDate: () => {},
      onJumpToGridDate: () => {},
    }),
  );
  assert.ok(eventsHtml.includes('events-directory-heading'));
  assert.ok(eventsHtml.includes('557th Parkash'));

  const sangrandsHtml = renderToString(
    React.createElement(SangrandsTableView, {
      lang: 'en',
      selectedSambat: 2083,
      onSelectSambat: () => {},
      onSelectDate: () => {},
    }),
  );
  assert.ok(sangrandsHtml.includes('sangrands-heading'));
  assert.ok(sangrandsHtml.includes('scope="col"'));

  const boundary = new TabErrorBoundary({
    lang: 'en',
    resetKey: 'events',
    onReturnToJantri: () => {},
    children: null,
  });
  assert.deepEqual(
    TabErrorBoundary.getDerivedStateFromError(new Error('Failed to fetch dynamically imported module')),
    {hasError: true, errorMessage: 'Failed to fetch dynamically imported module'},
  );
  assert.ok(boundary);

  assert.equal(
    isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: ./assets/EventsDirectoryView-abc.js')),
    true,
  );
  assert.equal(isChunkLoadError(new Error('ChunkLoadError: Loading chunk 12 failed.')), true);
  assert.equal(isChunkLoadError(new Error('Unrelated error')), false);
});

test('Audit fixes: lazy 2082/early-2083/2084 lite chunks, optimized logo.webp, valid llms.txt markdown formatting, and Apache security headers', async () => {
  const {getJantriDayLite, hasLoadedCoreEventsForSambat, loadCoreEventsForSambat} = await import('./jantriLite');

  // Active Poh Sambat 2083 window (2026-12-01..2027-01-31) is eagerly available; outer 2083, 2082 & 2084 load cleanly on demand
  assert.equal(hasLoadedCoreEventsForSambat(2083), true);
  const dec20_2083 = getJantriDayLite('2026-12-20');
  assert.equal(dec20_2083.solar.day, 5);
  assert.equal(dec20_2083.solar.monthMeta.nameEn, 'Poh');
  assert.equal(dec20_2083.solar.sambat, 2083);
  const dec28_2083 = getJantriDayLite('2026-12-28');
  assert.ok(dec28_2083.events.some((e) => /Chhote Sahibzade/i.test(e.titleEn)));

  const loaded2083Outer = await loadCoreEventsForSambat(2083);
  const loaded2082 = await loadCoreEventsForSambat(2082);
  const loaded2084 = await loadCoreEventsForSambat(2084);
  assert.equal(loaded2083Outer, true);
  assert.equal(loaded2082, true);
  assert.equal(loaded2084, true);
  assert.equal(hasLoadedCoreEventsForSambat(2083, '2026-04-14'), true);
  assert.equal(hasLoadedCoreEventsForSambat(2083, '2026-11-24'), true);
  assert.equal(hasLoadedCoreEventsForSambat(2083, '2027-02-20'), true);
  assert.equal(hasLoadedCoreEventsForSambat(2082), true);
  assert.equal(hasLoadedCoreEventsForSambat(2084), true);

  const nov24_2083 = getJantriDayLite('2026-11-24');
  assert.ok(nov24_2083.events.some((e) => /557th Parkash/i.test(e.titleEn)));
  const feb20_2083 = getJantriDayLite('2027-02-20');
  assert.ok(feb20_2083.events.some((e) => /Bhagat Ravidas/i.test(e.titleEn)));
  const vaisakhi2083 = getJantriDayLite('2026-04-14');
  assert.ok(vaisakhi2083.events.some((e) => /Vaisakhi|Khalsa/i.test(e.titleEn)));
  const vaisakhi2084 = getJantriDayLite('2027-04-14');
  assert.ok(vaisakhi2084.events.some((e) => /Vaisakhi|Khalsa/i.test(e.titleEn)));
  const parkash2082 = getJantriDayLite('2025-11-05');
  assert.ok(parkash2082.events.some((e) => /556th Parkash/i.test(e.titleEn)));

  const logoWebpBytes = readFileSync(join(process.cwd(), 'public', 'logo.webp')).byteLength;
  assert.ok(logoWebpBytes <= 3500, `Expected compact 80x80 logo.webp <= 3.5 KB, got ${logoWebpBytes} bytes`);

  // Verify public/llms.txt structure & Markdown links per llmstxt.org spec
  const llmsTxt = readFileSync(join(process.cwd(), 'public', 'llms.txt'), 'utf8');
  const llmsLines = llmsTxt.trimEnd().split(/\r?\n/);
  assert.ok(llmsLines[0].startsWith('# '), 'llms.txt must start with an H1 heading');
  assert.ok(
    llmsLines.some((l) => l.startsWith('> ')),
    'llms.txt must include a blockquote summary',
  );
  assert.ok(
    llmsLines.some((l) => l.startsWith('## ')),
    'llms.txt must include H2 sections',
  );
  // Every URL line in llms.txt should use standard Markdown [label](url) links
  for (const line of llmsLines) {
    if (/https?:\/\//.test(line) || /mailto:/.test(line)) {
      assert.match(line, /^- \[[^\]]+\]\((https?:\/\/|mailto:)[^)]+\)/);
    }
  }

  // Verify public/.htaccess security headers
  const htaccess = readFileSync(join(process.cwd(), 'public', '.htaccess'), 'utf8');
  assert.match(htaccess, /Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"/);
  assert.match(htaccess, /Header always set X-Frame-Options "SAMEORIGIN"/);
  assert.match(htaccess, /Header always set Permissions-Policy "camera=\(\), microphone=\(\), geolocation=\(\), payment=\(\), usb=\(\)"/);
  assert.match(htaccess, /Header always set Referrer-Policy "strict-origin-when-cross-origin"/);
  assert.match(htaccess, /Header always set X-Content-Type-Options "nosniff"/);
});

test('Batch task: 7 date fixes, 5 conflict flags, traditional-unverified labels, and perpetual inheritance (Sambat 2082–2085)', () => {
  const all = getAllDirectoryObservances();
  const byId = new Map(all.map((o) => [o.id, o]));

  // A1. Baba Fateh Singh Ji — Phagun Sudhi 11 across 2082–2084 + 2085
  assert.equal(byId.get('2082-janam-sahibzada-baba-fateh-singh-ji')?.date, '2026-02-27');
  assert.equal(byId.get('2083-janam-sahibzada-baba-fateh-singh-ji')?.date, '2027-03-18');
  assert.equal(byId.get('2084-janam-sahibzada-baba-fateh-singh-ji')?.date, '2028-03-07');
  for (const id of [
    '2082-janam-sahibzada-baba-fateh-singh-ji',
    '2083-janam-sahibzada-baba-fateh-singh-ji',
    '2084-janam-sahibzada-baba-fateh-singh-ji',
  ]) {
    assert.equal(byId.get(id)?.calendarType, 'lunar_tithi');
    assert.match(byId.get(id)?.ruleEn ?? '', /Phagun Sudhi 11/);
  }
  assert.equal(getJantriDay('2029-02-25').events.some((e) => e.id === '2085-janam-sahibzada-baba-fateh-singh-ji'), true);

  // A2. Guru Angad Dev Ji Parkash & co-anchored Mata Khivi Ji — Vaisakh Vadhi 1
  assert.equal(byId.get('2082-parkash-guru-angad-dev')?.date, '2025-04-13');
  assert.equal(byId.get('2083-parkash-guru-angad-dev')?.date, '2026-04-03');
  assert.equal(byId.get('2084-parkash-guru-angad-dev')?.date, '2027-04-21');
  assert.equal(byId.get('2082-guru-angad-dev-parivar-mata-khivi-ji')?.date, '2025-04-13');
  assert.equal(byId.get('2083-guru-angad-dev-parivar-mata-khivi-ji')?.date, '2026-04-03');
  assert.equal(byId.get('2084-guru-angad-dev-parivar-mata-khivi-ji')?.date, '2027-04-21');
  assert.equal(getJantriDay('2028-04-10').events.some((e) => e.id === '2085-parkash-guru-angad-dev'), true);
  assert.equal(getJantriDay('2028-04-10').events.some((e) => e.id === '2085-guru-angad-dev-parivar-mata-khivi-ji'), true);

  // A3. Guru Harkrishan Ji Parkash — Sawan Vadhi 10; duplicate solar entries removed
  assert.equal(byId.get('2082-parkash-guru-harkrishan')?.date, '2025-07-20');
  assert.equal(byId.get('2083-parkash-guru-harkrishan')?.date, '2026-08-08');
  assert.equal(byId.get('2084-parkash-guru-harkrishan')?.date, '2027-07-29');
  assert.ok(!all.some((o) => o.id.includes('solar-parkash-guru-harkrishan-guru-har-rai-parivar')));

  // A4. Guru Hargobind Sahib Ji Gurgaddi — Jeth Vadhi 14 (single entry per year)
  assert.equal(byId.get('2082-gurgaddi-guru-hargobind-sahib')?.date, '2025-05-26');
  assert.equal(byId.get('2083-gurgaddi-guru-hargobind-sahib')?.date, '2026-06-14');
  assert.equal(byId.get('2084-gurgaddi-guru-hargobind-sahib')?.date, '2027-06-03');
  assert.equal(all.filter((o) => o.id.includes('gurgaddi-guru-hargobind')).length, 3);
  assert.equal(getJantriDay('2028-05-23').events.some((e) => e.id === '2085-gurgaddi-guru-hargobind-sahib'), true);

  // A5. Guru Arjan Dev Ji — duplicate solar entries removed, 2082 Jujhar standalone, 2083 title cleaned
  assert.ok(!all.some((o) => o.id === '2082-parkash-guru-arjan-dev-sahibzada-jujhar'));
  assert.ok(!all.some((o) => o.id === '2084-parkash-guru-arjan-dev-ji-guru-ram-das-parivar'));
  assert.ok(byId.has('2082-janam-sahibzada-baba-jujhar-singh-ji'));
  assert.ok(!/jujhar/i.test(byId.get('2083-parkash-guru-arjan-dev')?.titleEn ?? ''));
  assert.equal(all.filter((o) => o.id.includes('parkash-guru-arjan')).length, 3);

  // A6. Guru Tegh Bahadur Ji — duplicate solar Parkash entries removed
  assert.ok(!all.some((o) => o.id.includes('solar-parkash-guru-tegh-bahadur-ji')));
  assert.equal(all.filter((o) => o.id.includes('parkash-guru-tegh')).length, 3);

  // A7. Mai Bhago / Mata Bhag Kaur Ji — zero standalone calendar entries across 2082–2084
  assert.ok(!all.some((o) => /mai-bhago|bhag-kaur/i.test(o.id) || /mai bhago|bhag kaur/i.test(o.titleEn)));

  // B. 5 Conflict flags across 2082–2084 with non-empty conflict notes
  const conflictPatterns = [
    /janam-sahibzada-baba-zorawar-singh-ji$/,
    /janam-sahibzada-baba-jujhar-singh-ji$/,
    /gurgaddi-guru-gobind-singh-ji$/,
    /joti-jot-guru-harkrishan-gurgaddi-guru-tegh-bahadur$/,
    /vadde-sahibzade(-chamkaur)?$/,
    /shaheedi-panj-pyare-chamkaur$/,
  ];
  for (const pattern of conflictPatterns) {
    const matches = all.filter((o) => pattern.test(o.id));
    assert.equal(matches.length, 3, `Expected 3 entries (2082–2084) for ${pattern}, got ${matches.length}`);
    for (const m of matches) {
      assert.equal(m.verificationStatus, 'conflict', `Expected conflict status on ${m.id}`);
      assert.ok(m.conflictNoteEn && m.conflictNoteEn.length > 20, `Missing conflictNoteEn on ${m.id}`);
      assert.ok(m.conflictNotePa && m.conflictNotePa.length > 10, `Missing conflictNotePa on ${m.id}`);
    }
  }

  // C. Traditional — not verified labels across 2082–2084
  const traditionalPatterns: Array<[RegExp, number]> = [
    [/joti-jot-mata-jito-ji$/, 3],
    [/bhagat-jaidev-ji$/, 3],
    [/guru-angad-dev-parivar-mata-khivi-ji$/, 3],
    [/guru-amar-das-parivar-mata-mansa-devi-ji$/, 3],
    [/all-11-bhatt-sahibaan-sggs$/, 1], // 2082/2083 use Adi Bir colophon entries
    [/bhagat-bani-trilochan-beni-bhikhan-sadhna-parmanand-surdas$/, 3],
    [/bhai-satta-bhai-balwand-ji$/, 3],
    [/guru-nanak-parivar-bebe-nanaki-mata-sulakhni-baba-lakhmi-das$/, 3],
    [/mata-sundri-ji-remembrance$/, 3],
    [/bhagat-sain-ji$/, 3],
    [/bhagat-ramanand-ji$/, 3],
    [/bhagat-pipa-ji$/, 3],
  ];
  for (const [pattern, expectedCount] of traditionalPatterns) {
    const matches = all.filter((o) => pattern.test(o.id));
    assert.equal(matches.length, expectedCount, `Expected ${expectedCount} entries for ${pattern}, got ${matches.length}`);
    for (const m of matches) {
      assert.equal(m.verificationStatus, 'traditional-unverified', `Expected traditional-unverified on ${m.id}`);
    }
  }
});
