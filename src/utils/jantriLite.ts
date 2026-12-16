import {COMPACT_EVENTS_2083} from '../data/eventsLite2083';
import {decodeCompactEventTuples, type CompactEventsTable} from '../data/eventsLiteTypes';
import type {HistoricalEvent, JantriDay} from '../data/types';
import {
  addDaysIso,
  getBikramiSolarDate,
  getLunarInfoCached,
  getSolarMonthSpanByYearMonth,
  toIsoDate,
} from './bikramiCore';

export type PerpetualEventsResolver = (isoDate: string, sambat: number) => HistoricalEvent[];
export type CoreLiteSambat = 2082 | 2083 | 2084;

const coreTables = new Map<number, CompactEventsTable>([[2083, COMPACT_EVENTS_2083]]);
const pendingCoreLoads = new Map<number, Promise<boolean>>();
const decodedCache = new Map<string, HistoricalEvent[]>();

export function isCoreLiteSambat(sambat: number): sambat is CoreLiteSambat {
  return sambat === 2082 || sambat === 2083 || sambat === 2084;
}

export function hasLoadedCoreEventsForSambat(sambat: number): boolean {
  return coreTables.has(sambat);
}

export function loadCoreEventsForSambat(sambat: CoreLiteSambat): Promise<boolean> {
  if (coreTables.has(sambat)) {
    return Promise.resolve(true);
  }
  const existing = pendingCoreLoads.get(sambat);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    try {
      if (sambat === 2082) {
        const mod = await import('../data/eventsLite2082');
        coreTables.set(2082, mod.COMPACT_EVENTS_2082);
        return true;
      }
      if (sambat === 2084) {
        const mod = await import('../data/eventsLite2084');
        coreTables.set(2084, mod.COMPACT_EVENTS_2084);
        return true;
      }
      return true;
    } catch {
      return false;
    } finally {
      pendingCoreLoads.delete(sambat);
    }
  })();

  pendingCoreLoads.set(sambat, promise);
  return promise;
}

export function getLiteEventsForDate(isoDate: string, sambat?: number): HistoricalEvent[] {
  const cached = decodedCache.get(isoDate);
  if (cached) return cached;
  const resolvedSambat = sambat ?? getBikramiSolarDate(isoDate).sambat;
  const table = coreTables.get(resolvedSambat);
  if (!table) return [];
  const decoded = decodeCompactEventTuples(isoDate, table[isoDate]);
  decodedCache.set(isoDate, decoded);
  return decoded;
}

/**
 * Lightweight JantriDay builder for initial calendar grid and TodayHero render.
 * Uses the eagerly bundled Sambat 2083 tuple index and lazily loaded Sambat 2082/2084
 * tuple chunks, falling back to an optional perpetual events resolver for 2085+ / 1900–2081.
 */
export function getJantriDayLite(
  isoDate: string,
  inCurrentGridMonth = true,
  perpetualResolver?: PerpetualEventsResolver | null,
): JantriDay {
  const [gregorianYear, gregorianMonth, gregorianDay] = isoDate.split('-').map(Number);
  const weekdayIndex = new Date(Date.UTC(gregorianYear, gregorianMonth - 1, gregorianDay)).getUTCDay();
  const solar = getBikramiSolarDate(isoDate);
  const lunar = getLunarInfoCached(isoDate);

  const isCoreSambat = isCoreLiteSambat(solar.sambat);
  const events = isCoreSambat
    ? hasLoadedCoreEventsForSambat(solar.sambat)
      ? getLiteEventsForDate(isoDate, solar.sambat)
      : perpetualResolver
        ? perpetualResolver(isoDate, solar.sambat)
        : []
    : perpetualResolver
      ? perpetualResolver(isoDate, solar.sambat)
      : [];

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
 * without pulling full historical prose into the initial bundle.
 */
export function getSolarMonthCalendarGridLite(
  sambat: number,
  monthId: number,
  perpetualResolver?: PerpetualEventsResolver | null,
): JantriDay[] {
  const span = getSolarMonthSpanByYearMonth(sambat, monthId);
  const [startY, startM, startD] = span.startDate.split('-').map(Number);
  const startWeekday = new Date(Date.UTC(startY, startM - 1, startD)).getUTCDay();
  const totalCells = startWeekday + span.days > 35 ? 42 : 35;

  const gridStartIso = addDaysIso(span.startDate, -startWeekday);
  const cells: JantriDay[] = [];
  for (let i = 0; i < totalCells; i++) {
    const iso = addDaysIso(gridStartIso, i);
    const inCurrentGridMonth = i >= startWeekday && i < startWeekday + span.days;
    cells.push(getJantriDayLite(iso, inCurrentGridMonth, perpetualResolver));
  }
  return cells;
}

/**
 * Generate a 7-column calendar grid (Sunday to Saturday) for any Gregorian month
 * without pulling full historical prose into the initial bundle.
 */
export function getMonthCalendarGridLite(
  year: number,
  monthIndex0: number,
  perpetualResolver?: PerpetualEventsResolver | null,
): JantriDay[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex0, 1));
  const startWeekday = firstOfMonth.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const firstIso = toIsoDate(year, monthIndex0 + 1, 1);
  const gridStartIso = addDaysIso(firstIso, -startWeekday);

  const cells: JantriDay[] = [];
  for (let i = 0; i < totalCells; i++) {
    const iso = addDaysIso(gridStartIso, i);
    const inCurrentGridMonth = i >= startWeekday && i < startWeekday + daysInMonth;
    cells.push(getJantriDayLite(iso, inCurrentGridMonth, perpetualResolver));
  }
  return cells;
}
