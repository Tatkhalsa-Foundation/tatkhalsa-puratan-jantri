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
export type CoreChunkId = '2082' | '2083-early' | '2083' | '2083-late' | '2084';

const SAMBAT_2083_EAGER_START_ISO = '2026-12-13';
const SAMBAT_2083_EAGER_END_ISO = '2027-01-16';

const coreChunks = new Map<CoreChunkId, CompactEventsTable>([['2083', COMPACT_EVENTS_2083]]);
const pendingCoreLoads = new Map<CoreChunkId, Promise<boolean>>();
const decodedCache = new Map<string, HistoricalEvent[]>();

export function isCoreLiteSambat(sambat: number): sambat is CoreLiteSambat {
  return sambat === 2082 || sambat === 2083 || sambat === 2084;
}

export function getCoreChunkIdForDate(isoDate: string, sambat: number): CoreChunkId | null {
  if (sambat === 2082) return '2082';
  if (sambat === 2083) {
    if (isoDate < SAMBAT_2083_EAGER_START_ISO) return '2083-early';
    if (isoDate > SAMBAT_2083_EAGER_END_ISO) return '2083-late';
    return '2083';
  }
  if (sambat === 2084) return '2084';
  return null;
}

export function hasLoadedCoreChunk(chunkId: CoreChunkId): boolean {
  return coreChunks.has(chunkId);
}

export function hasLoadedCoreEventsForSambat(sambat: number, isoDate?: string): boolean {
  if (!isCoreLiteSambat(sambat)) return false;
  if (isoDate) {
    const chunkId = getCoreChunkIdForDate(isoDate, sambat);
    return chunkId ? coreChunks.has(chunkId) : false;
  }
  return coreChunks.has(String(sambat) as CoreChunkId);
}

export function loadCoreEventsChunk(chunkId: CoreChunkId): Promise<boolean> {
  if (coreChunks.has(chunkId)) {
    return Promise.resolve(true);
  }
  const existing = pendingCoreLoads.get(chunkId);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    try {
      if (chunkId === '2082') {
        const mod = await import('../data/eventsLite2082');
        coreChunks.set('2082', mod.COMPACT_EVENTS_2082);
        return true;
      }
      if (chunkId === '2083-early') {
        const mod = await import('../data/eventsLite2083Early');
        coreChunks.set('2083-early', mod.COMPACT_EVENTS_2083_EARLY);
        return true;
      }
      if (chunkId === '2083-late') {
        const mod = await import('../data/eventsLite2083Late');
        coreChunks.set('2083-late', mod.COMPACT_EVENTS_2083_LATE);
        return true;
      }
      if (chunkId === '2084') {
        const mod = await import('../data/eventsLite2084');
        coreChunks.set('2084', mod.COMPACT_EVENTS_2084);
        return true;
      }
      return true;
    } catch {
      return false;
    } finally {
      pendingCoreLoads.delete(chunkId);
    }
  })();

  pendingCoreLoads.set(chunkId, promise);
  return promise;
}

export function loadCoreEventsForSambat(sambat: CoreLiteSambat): Promise<boolean> {
  if (sambat === 2083) {
    return Promise.all([
      loadCoreEventsChunk('2083-early'),
      loadCoreEventsChunk('2083-late'),
    ]).then((results) => results.every(Boolean));
  }
  return loadCoreEventsChunk(String(sambat) as CoreChunkId);
}

export function getLiteEventsForDate(isoDate: string, sambat?: number): HistoricalEvent[] {
  const cached = decodedCache.get(isoDate);
  if (cached) return cached;
  const resolvedSambat = sambat ?? getBikramiSolarDate(isoDate).sambat;
  const chunkId = getCoreChunkIdForDate(isoDate, resolvedSambat);
  if (!chunkId) return [];
  const table = coreChunks.get(chunkId);
  if (!table) return [];
  const decoded = decodeCompactEventTuples(isoDate, table[isoDate]);
  decodedCache.set(isoDate, decoded);
  return decoded;
}

/**
 * Lightweight JantriDay builder for initial calendar grid and TodayHero render.
 * Uses the eagerly bundled active Poh 2083 tuple index and lazily loaded
 * early-2083 / late-2083 / 2082 / 2084 tuple chunks, falling back to an optional
 * perpetual events resolver for 2085+ / 1900–2081.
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

  const chunkId = getCoreChunkIdForDate(isoDate, solar.sambat);
  const events = chunkId
    ? hasLoadedCoreChunk(chunkId)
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
