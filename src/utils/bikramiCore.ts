import {PRECOMPUTED_LUNAR_2083} from '../data/precomputedLunar2083';
import {
  BIKRAMI_MONTHS,
  getBikramiMonthMeta,
  GREGORIAN_MONTHS,
  SOLAR_MONTH_SPANS,
  WEEKDAYS,
} from '../data/sambatData';
import type {
  BikramiSolarDate,
  DualTimeDisplay,
  JantriDay,
  LanguageMode,
  LunarInfo,
  SolarMonthSpan,
  UpcomingMilestone,
} from '../data/types';
import {decodeCompactLunarTuple, type CompactLunarTuple} from './lunarTupleDecoder';

export interface PerpetualAstronomyEngine {
  computeLunarInfoForDate: (isoDate: string) => LunarInfo;
  computeSolarMonthSpansForSambat: (sambat: number) => SolarMonthSpan[];
}

export const SAMBAT_2083_LUNAR_MIN_ISO = '2026-03-01';
export const SAMBAT_2083_LUNAR_MAX_ISO = '2027-04-20';

let precomputedLunarOuter: Readonly<Record<string, CompactLunarTuple>> | null = null;
let perpetualAstronomyEngine: PerpetualAstronomyEngine | null = null;
const pendingFallbackLunarDates = new Set<string>();

/** Register lazy-loaded outer Sambat 2083 precomputed lunar table. */
export function registerPrecomputedLunarOuter(
  table: Readonly<Record<string, CompactLunarTuple>>,
): void {
  precomputedLunarOuter = table;
  for (const iso of pendingFallbackLunarDates) {
    if (table[iso]) {
      lunarCache.delete(iso);
      pendingFallbackLunarDates.delete(iso);
    }
  }
}

export function hasPrecomputedLunarOuter(): boolean {
  return precomputedLunarOuter !== null;
}

export function isWithinSambat2083LunarWindow(isoDate: string): boolean {
  return isoDate >= SAMBAT_2083_LUNAR_MIN_ISO && isoDate <= SAMBAT_2083_LUNAR_MAX_ISO;
}

/** Register full Meeus astronomy engine for years outside precomputed Sambat 2083 / verified 2082–2084 spans. */
export function registerPerpetualAstronomyEngine(engine: PerpetualAstronomyEngine): void {
  perpetualAstronomyEngine = engine;
  for (const iso of pendingFallbackLunarDates) {
    lunarCache.delete(iso);
  }
  pendingFallbackLunarDates.clear();
}

export function hasPerpetualAstronomyEngine(): boolean {
  return perpetualAstronomyEngine !== null;
}

export function hasPrecomputedLunar(isoDate: string): boolean {
  return Boolean(PRECOMPUTED_LUNAR_2083[isoDate] || precomputedLunarOuter?.[isoDate]);
}

/**
 * Lightweight, framework-agnostic core Puratan Bikrami solar/lunar engine.
 * Contains ZERO historical prose/citation datasets so the initial calendar bundle
 * parses quickly with minimal mobile Total Blocking Time (TBT).
 */

const GURMUKHI_DIGITS = ['੦', '੧', '੨', '੩', '੪', '੫', '੬', '੭', '੮', '੯'] as const;

export const MIN_PERPETUAL_SAMBAT = 1957; // 1900 CE
export const MAX_PERPETUAL_SAMBAT = 2207; // 2150 CE

export const SUPPORTED_MIN_MONTH = {year: 1900, monthIndex0: 0}; // Jan 1900
export const SUPPORTED_MAX_MONTH = {year: 2150, monthIndex0: 11}; // Dec 2150

/** Verified Punjabi solar months covering full Sambat 2082, 2083 & 2084 (Chet–Phagun each year). */
export const BROWSEABLE_SOLAR_SPANS: readonly SolarMonthSpan[] = SOLAR_MONTH_SPANS.filter(
  (s) => s.sambat === 2082 || s.sambat === 2083 || s.sambat === 2084,
);

export const VERIFIED_MIN_ISO = SOLAR_MONTH_SPANS[0].startDate; // 2025-03-14
export const VERIFIED_MAX_ISO = SOLAR_MONTH_SPANS[SOLAR_MONTH_SPANS.length - 1].endDate; // 2028-04-12

export const LOOKUP_MIN_ISO = '1900-01-01';
export const LOOKUP_MAX_ISO = '2150-12-31';

const lunarCache = new Map<string, LunarInfo>();
const solarSpansBySambatCache = new Map<number, readonly SolarMonthSpan[]>();

// Seed verified Sambat 2082, 2083, and 2084 into cache immediately
for (const verifiedYear of [2082, 2083, 2084]) {
  solarSpansBySambatCache.set(
    verifiedYear,
    SOLAR_MONTH_SPANS.filter((s) => s.sambat === verifiedYear),
  );
}

// Cached Intl.DateTimeFormat instances to avoid expensive ICU allocations on every render
interface DualTimeFormatters {
  localTime: Intl.DateTimeFormat;
  localDate: Intl.DateTimeFormat;
  localTz: Intl.DateTimeFormat;
}

const dualTimeFormatterCache = new Map<string, DualTimeFormatters>();

const IST_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
});

function getLocalDualTimeFormatters(tz: string): DualTimeFormatters {
  let entry = dualTimeFormatterCache.get(tz);
  if (!entry) {
    entry = {
      localTime: new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
      localDate: new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        day: 'numeric',
        month: 'short',
      }),
      localTz: new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        timeZoneName: 'short',
      }),
    };
    dualTimeFormatterCache.set(tz, entry);
  }
  return entry;
}

let cachedSystemTz: string | null = null;
function getDefaultSystemTimeZone(): string {
  if (!cachedSystemTz) {
    cachedSystemTz =
      (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC') ||
      'UTC';
  }
  return cachedSystemTz;
}

/** Convert Arabic digits in a number or string to Gurmukhi numerals (0-9 -> ੦-੯). */
export function toGurmukhiNumerals(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => GURMUKHI_DIGITS[Number(digit)]);
}

/** Format a number according to the active language mode. */
export function formatNum(value: number | string, lang: LanguageMode): string {
  return lang === 'pa' ? toGurmukhiNumerals(value) : String(value);
}

/** Convert YYYY-MM-DD into UTC midnight milliseconds. */
export function parseIsoDateUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Format UTC Date parts into YYYY-MM-DD. */
export function toIsoDate(year: number, month1: number, day: number): string {
  const mm = String(month1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

/** Add days to an ISO date string safely in UTC. */
export function addDaysIso(isoDate: string, deltaDays: number): string {
  const ms = parseIsoDateUtc(isoDate) + deltaDays * 86400000;
  const d = new Date(ms);
  return toIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Difference in whole calendar days: (isoB - isoA). */
export function diffDaysIso(isoA: string, isoB: string): number {
  return Math.round((parseIsoDateUtc(isoB) - parseIsoDateUtc(isoA)) / 86400000);
}

/**
 * Return all 12 Puratan Bikrami solar month spans (Chet through Phagun) for ANY Sambat year.
 * Returns verified static spans for Sambat 2082–2084; computes and caches astronomically for all other years.
 */
export function getSolarMonthSpansForSambat(sambat: number): readonly SolarMonthSpan[] {
  const clamped = Math.max(MIN_PERPETUAL_SAMBAT, Math.min(MAX_PERPETUAL_SAMBAT, Math.trunc(sambat)));
  let cached = solarSpansBySambatCache.get(clamped);
  if (!cached) {
    if (!perpetualAstronomyEngine) {
      throw new Error(
        `Perpetual astronomy engine not loaded for Sambat ${clamped}. Load bikramiEngine or astronomy first.`,
      );
    }
    cached = perpetualAstronomyEngine.computeSolarMonthSpansForSambat(clamped);
    solarSpansBySambatCache.set(clamped, cached);
  }
  return cached;
}

/** Return the SolarMonthSpan for a specific (sambat, monthId 1..12). */
export function getSolarMonthSpanByYearMonth(sambat: number, monthId: number): SolarMonthSpan {
  const spans = getSolarMonthSpansForSambat(sambat);
  const idx = Math.max(0, Math.min(11, monthId - 1));
  return spans[idx];
}

/** Step a (sambat, monthId 1..12) forward or backward by `delta` months, clamped to perpetual bounds. */
export function stepSolarYearMonth(
  sambat: number,
  monthId: number,
  delta: number,
): {sambat: number; monthId: number} {
  const total = sambat * 12 + (monthId - 1) + delta;
  const minTotal = MIN_PERPETUAL_SAMBAT * 12;
  const maxTotal = MAX_PERPETUAL_SAMBAT * 12 + 11;
  const clamped = Math.max(minTotal, Math.min(maxTotal, total));
  return {
    sambat: Math.floor(clamped / 12),
    monthId: (clamped % 12) + 1,
  };
}

/** Resolve Bikrami solar month, day, Sambat, and Sangrand flag for ANY Gregorian ISO date (1900–2150+). */
export function getBikramiSolarDate(isoDate: string): BikramiSolarDate {
  // Fast path: verified Sambat 2082–2084 window (plus Chet 2085 anchor)
  if (isoDate >= VERIFIED_MIN_ISO && isoDate <= VERIFIED_MAX_ISO) {
    for (const span of SOLAR_MONTH_SPANS) {
      if (isoDate >= span.startDate && isoDate <= span.endDate) {
        const day = diffDaysIso(span.startDate, isoDate) + 1;
        return {
          sambat: span.sambat,
          monthId: span.monthId,
          monthMeta: getBikramiMonthMeta(span.monthId),
          day,
          totalDaysInMonth: span.days,
          isSangrand: day === 1,
          sankrantiUtc: span.sankrantiUtc,
        };
      }
    }
  }

  // Perpetual astronomical lookup for any other year
  const [gregYear, gregMonth] = isoDate.split('-').map(Number);
  // Jan–Mar can belong to Sambat (gregYear + 56) or (gregYear + 57); Apr–Dec belongs to (gregYear + 57)
  const candidates = gregMonth <= 3 ? [gregYear + 56, gregYear + 57] : [gregYear + 57, gregYear + 56];

  for (const candidateSambat of candidates) {
    const spans = getSolarMonthSpansForSambat(candidateSambat);
    for (const span of spans) {
      if (isoDate >= span.startDate && isoDate <= span.endDate) {
        const day = diffDaysIso(span.startDate, isoDate) + 1;
        return {
          sambat: span.sambat,
          monthId: span.monthId,
          monthMeta: getBikramiMonthMeta(span.monthId),
          day,
          totalDaysInMonth: span.days,
          isSangrand: day === 1,
          sankrantiUtc: span.sankrantiUtc,
        };
      }
    }
  }

  // Extreme edge fallback (outside 1900–2150)
  const fallbackSpan = getSolarMonthSpansForSambat(
    Math.max(MIN_PERPETUAL_SAMBAT, Math.min(MAX_PERPETUAL_SAMBAT, gregYear + 57)),
  )[0];
  return {
    sambat: fallbackSpan.sambat,
    monthId: fallbackSpan.monthId,
    monthMeta: getBikramiMonthMeta(fallbackSpan.monthId),
    day: 1,
    totalDaysInMonth: fallbackSpan.days,
    isSangrand: true,
    sankrantiUtc: fallbackSpan.sankrantiUtc,
  };
}

/** O(1) cached lunar tithi lookup: hits precomputed table for Sambat 2082–2084, falls back to Meeus for other years. */
export function getLunarInfoCached(isoDate: string): LunarInfo {
  let info = lunarCache.get(isoDate);
  if (!info) {
    const precomputed = PRECOMPUTED_LUNAR_2083[isoDate] ?? precomputedLunarOuter?.[isoDate];
    if (precomputed) {
      info = decodeCompactLunarTuple(isoDate, precomputed);
      lunarCache.set(isoDate, info);
    } else if (perpetualAstronomyEngine) {
      info = perpetualAstronomyEngine.computeLunarInfoForDate(isoDate);
      lunarCache.set(isoDate, info);
    } else {
      pendingFallbackLunarDates.add(isoDate);
      info = decodeCompactLunarTuple(isoDate, [1, 0, 1, 0, 0, 0]);
      lunarCache.set(isoDate, info);
    }
  }
  return info;
}

/** Find index inside BROWSEABLE_SOLAR_SPANS for a given ISO date (clamped to valid range). */
export function getSolarMonthSpanIndexForDate(isoDate: string): number {
  for (let i = 0; i < BROWSEABLE_SOLAR_SPANS.length; i++) {
    const span = BROWSEABLE_SOLAR_SPANS[i];
    if (isoDate >= span.startDate && isoDate <= span.endDate) {
      return i;
    }
  }
  if (isoDate < BROWSEABLE_SOLAR_SPANS[0].startDate) return 0;
  return BROWSEABLE_SOLAR_SPANS.length - 1;
}

/** Describe the Gregorian date span covered by a Punjabi Solar Month (e.g. "16 Nov – 15 Dec 2026"). */
export function getGregorianHeaderForSolarSpan(span: SolarMonthSpan, lang: LanguageMode): string {
  const [sy, sm, sd] = span.startDate.split('-').map(Number);
  const [ey, em, ed] = span.endDate.split('-').map(Number);
  const sMonth = GREGORIAN_MONTHS[sm - 1];
  const eMonth = GREGORIAN_MONTHS[em - 1];

  if (lang === 'pa') {
    if (sy === ey) {
      return `${toGurmukhiNumerals(sd)} ${sMonth.pa} – ${toGurmukhiNumerals(ed)} ${eMonth.pa} ${toGurmukhiNumerals(ey)}`;
    }
    return `${toGurmukhiNumerals(sd)} ${sMonth.pa} ${toGurmukhiNumerals(sy)} – ${toGurmukhiNumerals(ed)} ${eMonth.pa} ${toGurmukhiNumerals(ey)}`;
  }

  if (sy === ey) {
    return `${sd} ${sMonth.shortEn} – ${ed} ${eMonth.shortEn} ${ey}`;
  }
  return `${sd} ${sMonth.shortEn} ${sy} – ${ed} ${eMonth.shortEn} ${ey}`;
}

/** Format a compact Gregorian sub-label for a calendar cell (e.g., "24 Nov" or "੨੪ ਨਵੰ"). */
export function formatShortGregorian(day: JantriDay, lang: LanguageMode): string {
  const gm = GREGORIAN_MONTHS[day.gregorianMonth - 1];
  if (lang === 'pa') {
    return `${toGurmukhiNumerals(day.gregorianDay)} ${gm.shortPa}`;
  }
  return `${day.gregorianDay} ${gm.shortEn}`;
}

/** Describe which Bikrami solar months & Sambats overlap a Gregorian month (e.g. "Katak – Maghar 2083"). */
export function getBikramiHeaderForGregorianMonth(
  year: number,
  monthIndex0: number,
  lang: LanguageMode,
): string {
  const firstIso = toIsoDate(year, monthIndex0 + 1, 1);
  const lastDay = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const lastIso = toIsoDate(year, monthIndex0 + 1, lastDay);

  const firstSolar = getBikramiSolarDate(firstIso);
  const lastSolar = getBikramiSolarDate(lastIso);

  if (lang === 'pa') {
    if (firstSolar.monthId === lastSolar.monthId) {
      return `${firstSolar.monthMeta.namePa} · ਸੰਮਤ ${toGurmukhiNumerals(firstSolar.sambat)}`;
    }
    if (firstSolar.sambat === lastSolar.sambat) {
      return `${firstSolar.monthMeta.namePa} – ${lastSolar.monthMeta.namePa} · ਸੰਮਤ ${toGurmukhiNumerals(firstSolar.sambat)}`;
    }
    return `${firstSolar.monthMeta.namePa} ${toGurmukhiNumerals(firstSolar.sambat)} – ${lastSolar.monthMeta.namePa} ${toGurmukhiNumerals(lastSolar.sambat)}`;
  }

  if (firstSolar.monthId === lastSolar.monthId) {
    return `${firstSolar.monthMeta.nameEn} · Sambat ${firstSolar.sambat}`;
  }
  if (firstSolar.sambat === lastSolar.sambat) {
    return `${firstSolar.monthMeta.nameEn} – ${lastSolar.monthMeta.nameEn} · Sambat ${firstSolar.sambat}`;
  }
  return `${firstSolar.monthMeta.nameEn} ${firstSolar.sambat} – ${lastSolar.monthMeta.nameEn} ${lastSolar.sambat}`;
}

/** Find next upcoming Sangrand, Puranmashi, and Masya from ANY ISO date (perpetual). */
export function getNextMilestones(fromIsoDate: string): {
  sangrand: UpcomingMilestone | null;
  puranmashi: UpcomingMilestone | null;
  masya: UpcomingMilestone | null;
} {
  let sangrand: UpcomingMilestone | null = null;
  let puranmashi: UpcomingMilestone | null = null;
  let masya: UpcomingMilestone | null = null;

  const curSolar = getBikramiSolarDate(fromIsoDate);
  const candidateSpans = [
    ...getSolarMonthSpansForSambat(curSolar.sambat),
    ...getSolarMonthSpansForSambat(curSolar.sambat + 1),
  ];

  for (const span of candidateSpans) {
    if (span.startDate >= fromIsoDate) {
      const meta = getBikramiMonthMeta(span.monthId);
      sangrand = {
        kind: 'sangrand',
        isoDate: span.startDate,
        daysRemaining: diffDaysIso(fromIsoDate, span.startDate),
        titleEn: `${meta.nameEn} Sangrand`,
        titlePa: `${meta.namePa} ਸੰਗਰਾਂਦ`,
        bikramiLabelEn: `1 ${meta.nameEn}, Sambat ${span.sambat}`,
        bikramiLabelPa: `੧ ${meta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(span.sambat)}`,
        transitionUtc: span.sankrantiUtc,
      };
      break;
    }
  }

  // Scan up to 35 days ahead for next Puranmashi and next Masya
  for (let offset = 0; offset <= 35; offset++) {
    const iso = addDaysIso(fromIsoDate, offset);
    const lunar = getLunarInfoCached(iso);
    if (!puranmashi && lunar.isPuranmashi) {
      const solar = getBikramiSolarDate(iso);
      puranmashi = {
        kind: 'puranmashi',
        isoDate: iso,
        daysRemaining: offset,
        titleEn: `${lunar.lunarMonthEn} Puranmashi`,
        titlePa: `${lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ`,
        bikramiLabelEn: `${solar.day} ${solar.monthMeta.nameEn}, Sambat ${solar.sambat}`,
        bikramiLabelPa: `${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(solar.sambat)}`,
        transitionUtc: lunar.tithiEndsAtUtc,
      };
    }
    if (!masya && lunar.isMasya) {
      const solar = getBikramiSolarDate(iso);
      masya = {
        kind: 'masya',
        isoDate: iso,
        daysRemaining: offset,
        titleEn: `${lunar.lunarMonthEn} Masya`,
        titlePa: `${lunar.lunarMonthPa} ਮੱਸਿਆ`,
        bikramiLabelEn: `${solar.day} ${solar.monthMeta.nameEn}, Sambat ${solar.sambat}`,
        bikramiLabelPa: `${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(solar.sambat)}`,
        transitionUtc: lunar.tithiEndsAtUtc,
      };
    }
    if (puranmashi && masya) break;
  }

  return {sangrand, puranmashi, masya};
}

/**
 * Pure Dual-Time Formatter: formats any UTC timestamp simultaneously in
 * Sri Anandpur Sahib (IST / Asia/Kolkata) and a supplied local IANA timezone.
 */
export function formatDualTime(utcIso: string, localTimeZone?: string): DualTimeDisplay {
  const date = new Date(utcIso);
  const resolvedLocalTz = localTimeZone || getDefaultSystemTimeZone();

  const normalizeAmPm = (raw: string): string =>
    raw
      .replace(/[\u00A0\u202F]/g, ' ')
      .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());

  const amritsarTime = normalizeAmPm(IST_TIME_FORMATTER.format(date));
  const amritsarDate = IST_DATE_FORMATTER.format(date);

  const localFormatters = getLocalDualTimeFormatters(resolvedLocalTz);
  const localTime = normalizeAmPm(localFormatters.localTime.format(date));
  const localDate = localFormatters.localDate.format(date);

  let localTimeZoneName = resolvedLocalTz;
  try {
    const parts = localFormatters.localTz.formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart) {
      const city = resolvedLocalTz.split('/').pop()?.replace(/_/g, ' ') || resolvedLocalTz;
      localTimeZoneName =
        city.toUpperCase() === tzPart.toUpperCase() ? tzPart : `${city} (${tzPart})`;
    }
  } catch {
    localTimeZoneName = resolvedLocalTz;
  }

  const isSameZone = resolvedLocalTz === 'Asia/Kolkata' || resolvedLocalTz === 'Asia/Calcutta';

  return {
    amritsarTime,
    amritsarDate,
    localTime,
    localDate,
    localTimeZoneName,
    isSameZone,
  };
}

/** Format a Gregorian ISO date cleanly in English, Gurmukhi, or Bilingual. */
export function formatGregorianDate(isoDate: string, lang: LanguageMode, includeWeekday = true): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const weekdayIndex = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const wd = WEEKDAYS[weekdayIndex];
  const gm = GREGORIAN_MONTHS[m - 1];

  if (lang === 'pa') {
    const core = `${toGurmukhiNumerals(d)} ${gm.pa} ${toGurmukhiNumerals(y)}`;
    return includeWeekday ? `${wd.fullPa}, ${core}` : core;
  }
  const core = `${d} ${gm.en} ${y}`;
  if (lang === 'bi' && includeWeekday) {
    return `${wd.fullEn} (${wd.fullPa}), ${core}`;
  }
  return includeWeekday ? `${wd.fullEn}, ${core}` : core;
}

/** Resolve actual "Ajj Da Din" Gregorian ISO date using the perpetual engine (supports 1900–2150+). */
export function getEffectiveTodayIso(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth() + 1;
  const d = referenceDate.getDate();
  const iso = toIsoDate(y, m, d);
  if (iso >= LOOKUP_MIN_ISO && iso <= LOOKUP_MAX_ISO) {
    return iso;
  }
  return '2026-11-21';
}

export function getAllSolarMonthsMeta() {
  return BIKRAMI_MONTHS;
}
