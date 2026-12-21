import type {BikramiMonthMeta, SolarMonthSpan} from './types';

export const POTHI_BASE_URL = 'https://pothi.tatkhalsa.in';
export const POTHI_BARAH_MAHA_URL = 'https://pothi.tatkhalsa.in/';

export const BIKRAMI_MONTHS: readonly BikramiMonthMeta[] = [
  {id: 1, key: 'chet', nameEn: 'Chet', namePa: 'ਚੇਤ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 2, key: 'vaisakh', nameEn: 'Vaisakh', namePa: 'ਵੈਸਾਖ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 3, key: 'jeth', nameEn: 'Jeth', namePa: 'ਜੇਠ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 4, key: 'harh', nameEn: 'Harh', namePa: 'ਹਾੜ੍ਹ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 5, key: 'sawan', nameEn: 'Sawan', namePa: 'ਸਾਵਣ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 6, key: 'bhadon', nameEn: 'Bhadon', namePa: 'ਭਾਦੋਂ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 7, key: 'assu', nameEn: 'Assu', namePa: 'ਅੱਸੂ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 8, key: 'katak', nameEn: 'Katak', namePa: 'ਕੱਤਕ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 9, key: 'maghar', nameEn: 'Maghar', namePa: 'ਮੱਘਰ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 10, key: 'poh', nameEn: 'Poh', namePa: 'ਪੋਹ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 11, key: 'magh', nameEn: 'Magh', namePa: 'ਮਾਘ', pothiUrl: POTHI_BARAH_MAHA_URL},
  {id: 12, key: 'phagun', nameEn: 'Phagun', namePa: 'ਫੱਗਣ', pothiUrl: POTHI_BARAH_MAHA_URL},
] as const;

type CompactSpanTuple = readonly [
  sambat: number,
  monthId: number,
  startDate: string,
  days: number,
  sankrantiUtc: string,
];

function computeEndDate(startDate: string, days: number): string {
  const [y, m, d] = startDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days - 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Verified Puratan Bikrami Solar Month Spans (Sidereal Sankranti Udaya in Punjab / Sri Anandpur Sahib IST).
 * Compactly encoded as [sambat, monthId, startDate, days, sankrantiUtc] to keep initial bundle lean.
 * Covers full Sambat 2082, 2083, 2084, and Chet 2085 opening anchor.
 */
const COMPACT_SOLAR_MONTH_SPANS: readonly CompactSpanTuple[] = [
  // Sambat 2082 (365 days)
  [2082, 1, '2025-03-14', 31, '2025-03-14T06:54:00Z'],
  [2082, 2, '2025-04-14', 31, '2025-04-13T15:16:00Z'],
  [2082, 3, '2025-05-15', 31, '2025-05-14T18:25:00Z'],
  [2082, 4, '2025-06-15', 31, '2025-06-14T18:30:00Z'],
  [2082, 5, '2025-07-16', 32, '2025-07-16T05:21:00Z'],
  [2082, 6, '2025-08-17', 31, '2025-08-16T13:48:00Z'],
  [2082, 7, '2025-09-17', 30, '2025-09-16T13:50:00Z'],
  [2082, 8, '2025-10-17', 30, '2025-10-17T01:55:00Z'],
  [2082, 9, '2025-11-16', 30, '2025-11-16T01:50:00Z'],
  [2082, 10, '2025-12-16', 29, '2025-12-15T16:33:00Z'],
  [2082, 11, '2026-01-14', 30, '2026-01-14T03:18:00Z'],
  [2082, 12, '2026-02-13', 29, '2026-02-12T16:14:00Z'],
  // Sambat 2083 (366 days)
  [2083, 1, '2026-03-14', 31, '2026-03-14T13:01:00Z'],
  [2083, 2, '2026-04-14', 31, '2026-04-13T21:22:00Z'],
  [2083, 3, '2026-05-15', 31, '2026-05-14T18:07:00Z'],
  [2083, 4, '2026-06-15', 31, '2026-06-15T00:37:00Z'],
  [2083, 5, '2026-07-16', 32, '2026-07-16T11:28:00Z'],
  [2083, 6, '2026-08-17', 31, '2026-08-16T19:55:00Z'],
  [2083, 7, '2026-09-17', 30, '2026-09-16T19:57:00Z'],
  [2083, 8, '2026-10-17', 30, '2026-10-17T08:02:00Z'],
  [2083, 9, '2026-11-16', 30, '2026-11-16T07:48:00Z'],
  [2083, 10, '2026-12-16', 29, '2026-12-15T22:24:00Z'],
  [2083, 11, '2027-01-14', 30, '2027-01-14T09:08:00Z'],
  [2083, 12, '2027-02-13', 30, '2027-02-12T22:09:00Z'],
  // Sambat 2084 (365 days)
  [2084, 1, '2027-03-15', 30, '2027-03-14T19:00:00Z'],
  [2084, 2, '2027-04-14', 31, '2027-04-14T03:30:00Z'],
  [2084, 3, '2027-05-15', 31, '2027-05-15T00:22:00Z'],
  [2084, 4, '2027-06-15', 32, '2027-06-15T06:58:00Z'],
  [2084, 5, '2027-07-17', 31, '2027-07-16T17:50:00Z'],
  [2084, 6, '2027-08-17', 31, '2027-08-17T02:12:00Z'],
  [2084, 7, '2027-09-17', 31, '2027-09-17T02:08:00Z'],
  [2084, 8, '2027-10-18', 30, '2027-10-17T14:04:00Z'],
  [2084, 9, '2027-11-17', 29, '2027-11-16T13:52:00Z'],
  [2084, 10, '2027-12-16', 30, '2027-12-16T04:31:00Z'],
  [2084, 11, '2028-01-15', 29, '2028-01-14T15:13:00Z'],
  [2084, 12, '2028-02-13', 30, '2028-02-13T04:12:00Z'],
  // Opening anchor of Sambat 2085
  [2085, 1, '2028-03-14', 30, '2028-03-14T00:58:00Z'],
];

export const SOLAR_MONTH_SPANS: readonly SolarMonthSpan[] = COMPACT_SOLAR_MONTH_SPANS.map(
  ([sambat, monthId, startDate, days, sankrantiUtc]) => ({
    sambat,
    monthId,
    startDate,
    endDate: computeEndDate(startDate, days),
    days,
    sankrantiUtc,
  }),
);

export const WEEKDAYS = [
  {index: 0, shortEn: 'Sun', fullEn: 'Sunday', shortPa: 'ਐਤ', fullPa: 'ਐਤਵਾਰ'},
  {index: 1, shortEn: 'Mon', fullEn: 'Monday', shortPa: 'ਸੋਮ', fullPa: 'ਸੋਮਵਾਰ'},
  {index: 2, shortEn: 'Tue', fullEn: 'Tuesday', shortPa: 'ਮੰਗਲ', fullPa: 'ਮੰਗਲਵਾਰ'},
  {index: 3, shortEn: 'Wed', fullEn: 'Wednesday', shortPa: 'ਬੁੱਧ', fullPa: 'ਬੁੱਧਵਾਰ'},
  {index: 4, shortEn: 'Thu', fullEn: 'Thursday', shortPa: 'ਵੀਰ', fullPa: 'ਵੀਰਵਾਰ'},
  {index: 5, shortEn: 'Fri', fullEn: 'Friday', shortPa: 'ਸ਼ੁੱਕਰ', fullPa: 'ਸ਼ੁੱਕਰਵਾਰ'},
  {index: 6, shortEn: 'Sat', fullEn: 'Saturday', shortPa: 'ਸ਼ਨਿ', fullPa: 'ਸ਼ਨਿੱਚਰਵਾਰ'},
] as const;

export const GREGORIAN_MONTHS = [
  {en: 'January', shortEn: 'Jan', pa: 'ਜਨਵਰੀ', shortPa: 'ਜਨ'},
  {en: 'February', shortEn: 'Feb', pa: 'ਫ਼ਰਵਰੀ', shortPa: 'ਫ਼ਰ'},
  {en: 'March', shortEn: 'Mar', pa: 'ਮਾਰਚ', shortPa: 'ਮਾਰ'},
  {en: 'April', shortEn: 'Apr', pa: 'ਅਪ੍ਰੈਲ', shortPa: 'ਅਪ੍ਰੈ'},
  {en: 'May', shortEn: 'May', pa: 'ਮਈ', shortPa: 'ਮਈ'},
  {en: 'June', shortEn: 'Jun', pa: 'ਜੂਨ', shortPa: 'ਜੂਨ'},
  {en: 'July', shortEn: 'Jul', pa: 'ਜੁਲਾਈ', shortPa: 'ਜੁਲਾ'},
  {en: 'August', shortEn: 'Aug', pa: 'ਅਗਸਤ', shortPa: 'ਅਗ'},
  {en: 'September', shortEn: 'Sep', pa: 'ਸਤੰਬਰ', shortPa: 'ਸਤੰ'},
  {en: 'October', shortEn: 'Oct', pa: 'ਅਕਤੂਬਰ', shortPa: 'ਅਕਤੂ'},
  {en: 'November', shortEn: 'Nov', pa: 'ਨਵੰਬਰ', shortPa: 'ਨਵੰ'},
  {en: 'December', shortEn: 'Dec', pa: 'ਦਸੰਬਰ', shortPa: 'ਦਸੰ'},
] as const;

export const TITHI_NAMES: readonly {
  pakshDay: number;
  en: string;
  pa: string;
  shortEn: string;
  shortPa: string;
}[] = [
  {pakshDay: 1, en: 'Ekam (Pratipada)', pa: 'ਏਕਮ', shortEn: '1', shortPa: '੧'},
  {pakshDay: 2, en: 'Dooj (Dwitiya)', pa: 'ਦੂਜ', shortEn: '2', shortPa: '੨'},
  {pakshDay: 3, en: 'Teej (Tritiya)', pa: 'ਤੀਜ', shortEn: '3', shortPa: '੩'},
  {pakshDay: 4, en: 'Chauth (Chaturthi)', pa: 'ਚੌਥ', shortEn: '4', shortPa: '੪'},
  {pakshDay: 5, en: 'Panchmi', pa: 'ਪੰਚਮੀ', shortEn: '5 · Panchmi', shortPa: '੫ · ਪੰਚਮੀ'},
  {pakshDay: 6, en: 'Chhat (Shashthi)', pa: 'ਛਠ', shortEn: '6', shortPa: '੬'},
  {pakshDay: 7, en: 'Saptami', pa: 'ਸਪਤਮੀ', shortEn: '7', shortPa: '੭'},
  {pakshDay: 8, en: 'Ashtami', pa: 'ਅਸ਼ਟਮੀ', shortEn: '8 · Ashtami', shortPa: '੮ · ਅਸ਼ਟਮੀ'},
  {pakshDay: 9, en: 'Naumi (Navami)', pa: 'ਨੌਮੀ', shortEn: '9', shortPa: '੯'},
  {pakshDay: 10, en: 'Dasmi (Dashami)', pa: 'ਦਸਮੀ', shortEn: '10', shortPa: '੧੦'},
  {pakshDay: 11, en: 'Ekadashi', pa: 'ਇਕਾਦਸ਼ੀ', shortEn: '11 · Ekadashi', shortPa: '੧੧ · ਇਕਾਦਸ਼ੀ'},
  {pakshDay: 12, en: 'Dwadashi', pa: 'ਦੁਆਦਸ਼ੀ', shortEn: '12', shortPa: '੧੨'},
  {pakshDay: 13, en: 'Teras (Trayodashi)', pa: 'ਤੇਰਸ', shortEn: '13', shortPa: '੧੩'},
  {pakshDay: 14, en: 'Chaudas (Chaturdashi)', pa: 'ਚੌਦਸ', shortEn: '14', shortPa: '੧੪'},
  {pakshDay: 15, en: 'Puranmashi / Masya', pa: 'ਪੂਰਨਮਾਸ਼ੀ / ਮੱਸਿਆ', shortEn: '15', shortPa: '੧੫'},
] as const;

export function getBikramiMonthMeta(monthId: number): BikramiMonthMeta {
  const normalized = ((monthId - 1) % 12 + 12) % 12;
  return BIKRAMI_MONTHS[normalized];
}
