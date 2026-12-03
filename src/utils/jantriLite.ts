import {getLiteEventsForDate} from '../data/eventsLite2082_2084';
import type {HistoricalEvent, JantriDay} from '../data/types';
import {
  addDaysIso,
  getBikramiSolarDate,
  getLunarInfoCached,
  getSolarMonthSpanByYearMonth,
  toIsoDate,
} from './bikramiCore';

export type PerpetualEventsResolver = (isoDate: string, sambat: number) => HistoricalEvent[];

/**
 * Lightweight JantriDay builder for initial calendar grid and TodayHero render.
 * Uses the compact Sambat 2082–2084 tuple index (no prose/citations) and falls back
 * to an optional lazily-loaded perpetual events resolver for years outside 2082–2084.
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

  const isCoreSambat = solar.sambat === 2082 || solar.sambat === 2083 || solar.sambat === 2084;
  const events = isCoreSambat
    ? getLiteEventsForDate(isoDate)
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
