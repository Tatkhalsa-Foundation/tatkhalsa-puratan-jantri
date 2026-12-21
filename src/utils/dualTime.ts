import type {DualTimeDisplay} from '../data/types';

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
