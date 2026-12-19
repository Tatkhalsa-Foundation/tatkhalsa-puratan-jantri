import {useEffect, useState} from 'react';
import {getEffectiveTodayIso} from '../utils/bikramiCore';
import {scheduleIdle} from '../utils/scheduleIdle';

export interface LiveClockSnapshot {
  now: Date;
  anandpurTime: string; // HH:MM:SS AM/PM in Asia/Kolkata
  anandpurDate: string;
  localTime: string; // HH:MM:SS AM/PM in device local timezone
  localDate: string;
  localTimeZoneLabel: string;
  isSameZone: boolean;
  effectiveTodayIso: string;
}

interface LiveClockFormatters {
  localTime: Intl.DateTimeFormat;
  localDate: Intl.DateTimeFormat;
  localTz: Intl.DateTimeFormat;
}

const IST_CLOCK_TIME_FMT = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

const IST_CLOCK_DATE_FMT = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
});

const localFormatterCache = new Map<string, LiveClockFormatters>();
let cachedDefaultTz: string | null = null;

function getDefaultTz(): string {
  if (!cachedDefaultTz) {
    cachedDefaultTz =
      (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC') ||
      'UTC';
  }
  return cachedDefaultTz;
}

function getLocalClockFormatters(tz: string): LiveClockFormatters {
  let entry = localFormatterCache.get(tz);
  if (!entry) {
    entry = {
      localTime: new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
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
    localFormatterCache.set(tz, entry);
  }
  return entry;
}

function normalizeAmPm(timeText: string): string {
  return timeText
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatLiveClockSnapshot(now: Date, localTimeZone?: string): LiveClockSnapshot {
  const resolvedLocalTz = localTimeZone || getDefaultTz();
  const localFmt = getLocalClockFormatters(resolvedLocalTz);

  const anandpurTime = normalizeAmPm(IST_CLOCK_TIME_FMT.format(now));
  const anandpurDate = IST_CLOCK_DATE_FMT.format(now);
  const localTime = normalizeAmPm(localFmt.localTime.format(now));
  const localDate = localFmt.localDate.format(now);

  let localTimeZoneLabel = resolvedLocalTz;
  try {
    const parts = localFmt.localTz.formatToParts(now);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart) {
      const city = resolvedLocalTz.split('/').pop()?.replace(/_/g, ' ') || resolvedLocalTz;
      localTimeZoneLabel =
        city.toUpperCase() === tzPart.toUpperCase() ? tzPart : `${city} (${tzPart})`;
    }
  } catch {
    localTimeZoneLabel = resolvedLocalTz;
  }

  const isSameZone = resolvedLocalTz === 'Asia/Kolkata' || resolvedLocalTz === 'Asia/Calcutta';

  return {
    now,
    anandpurTime,
    anandpurDate,
    localTime,
    localDate,
    localTimeZoneLabel,
    isSameZone,
    effectiveTodayIso: getEffectiveTodayIso(now),
  };
}

/**
 * Lightweight hook for top-level <App> that ONLY triggers a re-render when the local
 * Gregorian date actually rolls over at midnight (eliminates per-second full-tree re-renders).
 */
export function useTodayIso(): string {
  const [todayIso, setTodayIso] = useState<string>(() => getEffectiveTodayIso(new Date()));

  useEffect(() => {
    let intervalId: number | null = null;
    const checkDate = () => {
      const next = getEffectiveTodayIso(new Date());
      setTodayIso((prev) => (prev === next ? prev : next));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkDate();
    };
    const cancelIdle = scheduleIdle(() => {
      intervalId = window.setInterval(checkDate, 30000);
      document.addEventListener('visibilitychange', handleVisibility);
    }, 2000);
    return () => {
      cancelIdle();
      if (intervalId !== null) window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return todayIso;
}

/**
 * Live 1-second phone/device-synced clock hook alongside Sri Anandpur Sahib (IST).
 * Used inside isolated clock widgets so ticking seconds never re-render the full calendar grid.
 */
export function useLiveClock(): LiveClockSnapshot {
  const [snapshot, setSnapshot] = useState<LiveClockSnapshot>(() =>
    formatLiveClockSnapshot(new Date()),
  );

  useEffect(() => {
    let intervalId: number | null = null;
    const tick = () => {
      setSnapshot(formatLiveClockSnapshot(new Date()));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    const cancelIdle = scheduleIdle(() => {
      intervalId = window.setInterval(tick, 1000);
      document.addEventListener('visibilitychange', handleVisibility);
    }, 1000);
    return () => {
      cancelIdle();
      if (intervalId !== null) window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return snapshot;
}
