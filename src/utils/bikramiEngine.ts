import {getBikramiMonthProse} from '../data/bikramiMonthProse';
import {EVENTS_BY_DATE, HISTORICAL_EVENTS} from '../data/eventsData';
import {getBikramiMonthMeta} from '../data/sambatData';
import type {DirectoryObservance, HistoricalEvent, JantriDay} from '../data/types';
import {computeLunarInfoForDate, computeSolarMonthSpansForSambat} from './astronomy';
export {formatDualTime} from './dualTime';
import {
  addDaysIso,
  BROWSEABLE_SOLAR_SPANS,
  getBikramiSolarDate,
  getLunarInfoCached,
  getSolarMonthSpanByYearMonth,
  getSolarMonthSpansForSambat,
  LOOKUP_MAX_ISO,
  LOOKUP_MIN_ISO,
  registerPerpetualAstronomyEngine,
  toGurmukhiNumerals,
  toIsoDate,
} from './bikramiCore';
import {getEventsForDateInSambat, getHistoricalEventsForSambat} from './perpetualEvents';

registerPerpetualAstronomyEngine({
  computeLunarInfoForDate,
  computeSolarMonthSpansForSambat,
});

// Re-export all core solar/lunar/formatting utilities for full backwards compatibility
export {
  addDaysIso,
  BROWSEABLE_SOLAR_SPANS,
  diffDaysIso,
  formatGregorianDate,
  formatNum,
  formatShortGregorian,
  getAllSolarMonthsMeta,
  getBikramiHeaderForGregorianMonth,
  getBikramiSolarDate,
  getEffectiveTodayIso,
  getGregorianHeaderForSolarSpan,
  getLunarInfoCached,
  getNextMilestones,
  getSolarMonthSpanByYearMonth,
  getSolarMonthSpanIndexForDate,
  getSolarMonthSpansForSambat,
  LOOKUP_MAX_ISO,
  LOOKUP_MIN_ISO,
  MAX_PERPETUAL_SAMBAT,
  MIN_PERPETUAL_SAMBAT,
  parseIsoDateUtc,
  stepSolarYearMonth,
  SUPPORTED_MAX_MONTH,
  SUPPORTED_MIN_MONTH,
  toGurmukhiNumerals,
  toIsoDate,
  VERIFIED_MAX_ISO,
  VERIFIED_MIN_ISO,
} from './bikramiCore';

const directoryBySambatCache = new Map<number, readonly DirectoryObservance[]>();
let cachedDirectoryObservances: readonly DirectoryObservance[] | null = null;

/** Resolve all historical/projected Purab events (with full prose & citations) for a date in any Sambat year. */
export function getEventsForDate(isoDate: string, sambat?: number): HistoricalEvent[] {
  const resolvedSambat = sambat ?? getBikramiSolarDate(isoDate).sambat;
  if (resolvedSambat === 2082 || resolvedSambat === 2083 || resolvedSambat === 2084) {
    return EVENTS_BY_DATE.get(isoDate) ?? [];
  }
  return getEventsForDateInSambat(
    isoDate,
    resolvedSambat,
    getSolarMonthSpansForSambat(resolvedSambat),
    getLunarInfoCached,
  );
}

/** Get all HistoricalEvents for a specific Sambat year (verified for 2082–2084, rule-projected for other years). */
export function getAllEventsForSambat(sambat: number): readonly HistoricalEvent[] {
  return getHistoricalEventsForSambat(
    sambat,
    getSolarMonthSpansForSambat(sambat),
    getLunarInfoCached,
  );
}

/** Build full Puratan Jantri Day record (with prose & citations) for any ISO date. */
export function getJantriDay(isoDate: string, inCurrentGridMonth = true): JantriDay {
  const [gregorianYear, gregorianMonth, gregorianDay] = isoDate.split('-').map(Number);
  const weekdayIndex = new Date(Date.UTC(gregorianYear, gregorianMonth - 1, gregorianDay)).getUTCDay();
  const solar = getBikramiSolarDate(isoDate);
  const lunar = getLunarInfoCached(isoDate);
  const events = getEventsForDate(isoDate, solar.sambat);

  return {
    isoDate,
    gregorianYear,
    gregorianMonth,
    gregorianDay,
    weekdayIndex,
    inCurrentGridMonth,
    solar,
    lunar,
    events,
  };
}

/**
 * Generate a 7-column calendar grid (Sunday to Saturday) organized by a Punjabi Solar Month
 * for ANY Bikrami Sambat year and monthId (1..12).
 */
export function getSolarMonthCalendarGridByYearMonth(sambat: number, monthId: number): JantriDay[] {
  const span = getSolarMonthSpanByYearMonth(sambat, monthId);
  const [startY, startM, startD] = span.startDate.split('-').map(Number);
  const startWeekday = new Date(Date.UTC(startY, startM - 1, startD)).getUTCDay(); // 0 = Sun
  const totalCells = startWeekday + span.days > 35 ? 42 : 35;

  const gridStartIso = addDaysIso(span.startDate, -startWeekday);
  const cells: JantriDay[] = [];
  for (let i = 0; i < totalCells; i++) {
    const iso = addDaysIso(gridStartIso, i);
    const inCurrentGridMonth = i >= startWeekday && i < startWeekday + span.days;
    cells.push(getJantriDay(iso, inCurrentGridMonth));
  }
  return cells;
}

/** Backwards-compatible index-based solar month grid for Sambat 2082–2084. */
export function getSolarMonthCalendarGrid(spanIndex: number): JantriDay[] {
  const clamped = Math.max(0, Math.min(BROWSEABLE_SOLAR_SPANS.length - 1, spanIndex));
  const span = BROWSEABLE_SOLAR_SPANS[clamped];
  return getSolarMonthCalendarGridByYearMonth(span.sambat, span.monthId);
}

/**
 * Generate a clean 7-column calendar grid (Sunday to Saturday) for ANY Gregorian month.
 * Returns 35 or 42 JantriDay entries depending on month span.
 */
export function getMonthCalendarGrid(year: number, monthIndex0: number): JantriDay[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex0, 1));
  const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sun
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const firstIso = toIsoDate(year, monthIndex0 + 1, 1);
  const gridStartIso = addDaysIso(firstIso, -startWeekday);

  const cells: JantriDay[] = [];
  for (let i = 0; i < totalCells; i++) {
    const iso = addDaysIso(gridStartIso, i);
    const inCurrentGridMonth = i >= startWeekday && i < startWeekday + daysInMonth;
    cells.push(getJantriDay(iso, inCurrentGridMonth));
  }
  return cells;
}

/** Validate and convert ANY Gregorian ISO date (1900–2150) into a Puratan Bikrami JantriDay. */
export function lookupGregorianToBikrami(
  isoDate: string,
): {ok: true; day: JantriDay} | {ok: false; errorEn: string; errorPa: string} {
  const trimmed = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return {
      ok: false,
      errorEn: 'Enter a valid date in YYYY-MM-DD format.',
      errorPa: 'ਕਿਰਪਾ ਕਰਕੇ YYYY-MM-DD ਫਾਰਮੈਟ ਵਿੱਚ ਸਹੀ ਤਾਰੀਖ਼ ਦਰਜ ਕਰੋ।',
    };
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() + 1 !== m ||
    check.getUTCDate() !== d
  ) {
    return {
      ok: false,
      errorEn: 'That calendar date does not exist.',
      errorPa: 'ਇਹ ਕੈਲੰਡਰ ਤਾਰੀਖ਼ ਮੌਜੂਦ ਨਹੀਂ ਹੈ।',
    };
  }
  if (trimmed < LOOKUP_MIN_ISO || trimmed > LOOKUP_MAX_ISO) {
    return {
      ok: false,
      errorEn: 'Perpetual Puratan Bikrami lookup supports years 1900 through 2150 CE.',
      errorPa: 'ਨਿਰੰਤਰ ਪੁਰਾਤਨ ਬਿਕ੍ਰਮੀ ਖੋਜ ੧੯੦੦ ਤੋਂ ੨੧੫੦ ਈ. ਤੱਕ ਉਪਲਬਧ ਹੈ।',
    };
  }
  return {ok: true, day: getJantriDay(trimmed, true)};
}

const CATEGORY_PRIORITY: Record<DirectoryObservance['category'], number> = {
  gurpurab: 1,
  shaheedi: 2,
  khalsa: 3,
  barsi: 4,
  sangrand: 5,
  puranmashi: 6,
  masya: 7,
};

/** Build a chronologically sorted directory of all observances for a single Bikrami Sambat year (perpetual). */
export function getDirectoryObservancesForSambat(sambat: number): readonly DirectoryObservance[] {
  const cached = directoryBySambatCache.get(sambat);
  if (cached) return cached;

  const items: DirectoryObservance[] = [];
  const spans = getSolarMonthSpansForSambat(sambat);
  const events = getAllEventsForSambat(sambat);

  for (const ev of events) {
    items.push({
      id: ev.id,
      date: ev.date,
      sambat: ev.sambat,
      category: ev.category,
      calendarType: ev.calendarType,
      subGroups: ev.subGroups,
      titleEn: ev.titleEn,
      titlePa: ev.titlePa,
      ruleEn: ev.tithiRuleEn,
      rulePa: ev.tithiRulePa,
      summaryEn: ev.summaryEn,
      summaryPa: ev.summaryPa,
      ...(ev.verificationStatus ? {verificationStatus: ev.verificationStatus} : {}),
      ...(ev.conflictNoteEn ? {conflictNoteEn: ev.conflictNoteEn} : {}),
      ...(ev.conflictNotePa ? {conflictNotePa: ev.conflictNotePa} : {}),
      ...(ev.puratanVariantNote ? {puratanVariantNote: ev.puratanVariantNote} : {}),
      ...(ev.puratanVariantNotePa ? {puratanVariantNotePa: ev.puratanVariantNotePa} : {}),
      citationCount: ev.citations.length,
      sourceSearchText: [
        ...ev.citations.map((c) => `${c.sourceEn} ${c.sourcePa} ${c.referenceEn} ${c.referencePa}`),
        ev.verificationStatus === 'traditional-unverified'
          ? 'Traditional — not verified'
          : ev.verificationStatus === 'conflict'
            ? `Date conflict — needs verification ${ev.conflictNoteEn ?? ''} ${ev.conflictNotePa ?? ''}`
            : '',
      ]
        .filter(Boolean)
        .join(' '),
      pothiUrl: ev.pothiUrl ?? ev.citations.find((c) => c.pothiUrl)?.pothiUrl,
    });
  }

  for (const span of spans) {
    const meta = getBikramiMonthMeta(span.monthId);
    const prose = getBikramiMonthProse(span.monthId);
    items.push({
      id: `dir-sangrand-${span.sambat}-${meta.key}`,
      date: span.startDate,
      sambat: span.sambat,
      category: 'sangrand',
      calendarType: 'solar_parvishta',
      titleEn: `${meta.nameEn} Sangrand — 1 ${meta.nameEn}, Sambat ${span.sambat}`,
      titlePa: `${meta.namePa} ਸੰਗਰਾਂਦ — ੧ ${meta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(span.sambat)}`,
      ruleEn: `Solar Ingress · ${span.days} days (${prose.seasonEn})`,
      rulePa: `ਸੂਰਜੀ ਸੰਕ੍ਰਾਂਤੀ · ${toGurmukhiNumerals(span.days)} ਦਿਨ (${prose.seasonPa})`,
      summaryEn: `${prose.barahMahaRefEn} — "${prose.barahMahaOpeningTranslit}"`,
      summaryPa: `${prose.barahMahaRefPa} — "${prose.barahMahaOpeningPa}"`,
      citationCount: 1,
      sourceSearchText: `${meta.nameEn} ${meta.namePa} Sangrand Barah Maha ${prose.barahMahaRefEn}`,
      pothiUrl: meta.pothiUrl,
    });
  }

  if (spans.length > 0) {
    let cursor = spans[0].startDate;
    const endDate = spans[spans.length - 1].endDate;
    while (cursor <= endDate) {
      const solar = getBikramiSolarDate(cursor);
      const lunar = getLunarInfoCached(cursor);
      if (lunar.isPuranmashi) {
        items.push({
          id: `dir-puranmashi-${cursor}`,
          date: cursor,
          sambat: solar.sambat,
          category: 'puranmashi',
          calendarType: 'lunar_tithi',
          titleEn: `${lunar.lunarMonthEn} Puranmashi (Full Moon)`,
          titlePa: `${lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ`,
          ruleEn: `${lunar.lunarMonthEn} Sudhi 15 · ${solar.day} ${solar.monthMeta.nameEn}`,
          rulePa: `${lunar.lunarMonthPa} ਸੁਦੀ ੧੫ · ${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa}`,
          summaryEn: `Full moon observance of the ${lunar.lunarMonthEn} Purnimanta lunar month in Sambat ${solar.sambat}.`,
          summaryPa: `ਸੰਮਤ ${toGurmukhiNumerals(solar.sambat)} ਦੇ ${lunar.lunarMonthPa} ਚੰਦਰ ਮਹੀਨੇ ਦੀ ਪੂਰਨਮਾਸ਼ੀ (ਸੁਦੀ ੧੫)।`,
          citationCount: 0,
          sourceSearchText: `${lunar.lunarMonthEn} ${lunar.lunarMonthPa} Puranmashi full moon Sudhi 15`,
        });
      } else if (lunar.isMasya) {
        items.push({
          id: `dir-masya-${cursor}`,
          date: cursor,
          sambat: solar.sambat,
          category: 'masya',
          calendarType: 'lunar_tithi',
          titleEn: `${lunar.lunarMonthEn} Masya (New Moon)`,
          titlePa: `${lunar.lunarMonthPa} ਮੱਸਿਆ`,
          ruleEn: `${lunar.lunarMonthEn} Vadhi 15 · ${solar.day} ${solar.monthMeta.nameEn}`,
          rulePa: `${lunar.lunarMonthPa} ਵਦੀ ੧੫ · ${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa}`,
          summaryEn: `Amavasya / Masya new moon observance of ${lunar.lunarMonthEn} lunar month in Sambat ${solar.sambat}.`,
          summaryPa: `ਸੰਮਤ ${toGurmukhiNumerals(solar.sambat)} ਦੇ ${lunar.lunarMonthPa} ਚੰਦਰ ਮਹੀਨੇ ਦੀ ਮੱਸਿਆ (ਵਦੀ ੧੫)।`,
          citationCount: 0,
          sourceSearchText: `${lunar.lunarMonthEn} ${lunar.lunarMonthPa} Masya Amavasya new moon Vadhi 15`,
        });
      }
      cursor = addDaysIso(cursor, 1);
    }
  }

  items.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) return cmp;
    return CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category];
  });

  directoryBySambatCache.set(sambat, items);
  return items;
}

/**
 * Build a unified, chronologically sorted directory across verified Sambat 2082–2084.
 */
export function getAllDirectoryObservances(): readonly DirectoryObservance[] {
  if (cachedDirectoryObservances) {
    return cachedDirectoryObservances;
  }

  const items: DirectoryObservance[] = [
    ...getDirectoryObservancesForSambat(2082),
    ...getDirectoryObservancesForSambat(2083),
    ...getDirectoryObservancesForSambat(2084),
  ];

  items.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) return cmp;
    return CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category];
  });

  cachedDirectoryObservances = items;
  return items;
}

export {HISTORICAL_EVENTS};
