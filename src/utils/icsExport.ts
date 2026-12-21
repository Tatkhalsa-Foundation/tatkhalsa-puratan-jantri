import {getBikramiMonthProse} from '../data/bikramiMonthProse';
import {getBikramiMonthMeta} from '../data/sambatData';
import type {HistoricalEvent, IcsExportOptions, PersonalDesiDate} from '../data/types';
import {
  addDaysIso,
  formatDualTime,
  getAllEventsForSambat,
  getBikramiSolarDate,
  getLunarInfoCached,
  getSolarMonthSpansForSambat,
  toGurmukhiNumerals,
} from './bikramiEngine';
import {
  getPersonalDateKindLabel,
  resolveGregorianOccurrencesForPersonalDate,
} from './personalDates';

/**
 * Pure RFC 5545 iCalendar (.ics) generator for Tat Khalsa Puratan Jantri.
 * Supports perpetual Sambat years (2082–2084 verified + 2085–2150+ projected),
 * selective observance exports, static subscription feeds, and full 365/366-day daily Bikrami + Lunar exports.
 */

export interface IcsRecord {
  uid: string;
  date: string;
  summary: string;
  description: string;
  categories: string;
}

export function resolveSambatsForScope(scope: IcsExportOptions['sambatScope']): number[] {
  if (scope === 'all') return [2082, 2083, 2084];
  if (scope === '2082-2086') return [2082, 2083, 2084, 2085, 2086];
  const rangeMatch = scope.match(/^(\d{4})-(\d{4})$/);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (Number.isInteger(start) && Number.isInteger(end) && end >= start && end - start <= 10) {
      const years: number[] = [];
      for (let y = start; y <= end; y++) years.push(y);
      return years;
    }
  }
  const single = Number(scope);
  if (Number.isInteger(single) && single >= 1957 && single <= 2207) {
    return [single];
  }
  return [2083];
}

export function resolveDateRangeForScope(scope: IcsExportOptions['sambatScope']): {
  start: string;
  end: string;
  sambats: number[];
} {
  const sambats = resolveSambatsForScope(scope);
  const firstSpans = getSolarMonthSpansForSambat(sambats[0]);
  const lastSpans = getSolarMonthSpansForSambat(sambats[sambats.length - 1]);
  return {
    start: firstSpans[0].startDate,
    end: lastSpans[lastSpans.length - 1].endDate,
    sambats,
  };
}

/**
 * Strip raw line breaks and ASCII control characters from user-entered personal
 * Desi date fields so untrusted text cannot inject additional iCalendar properties.
 */
export function sanitizePersonalIcsField(value: string | undefined): string {
  if (!value) return '';
  return value
    .replace(/[\r\n\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function isoToIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  );
}

function renderVEvent(record: IcsRecord, dtStamp: string): string {
  const dtStart = isoToIcsDate(record.date);
  const dtEnd = isoToIcsDate(addDaysIso(record.date, 1));
  return [
    'BEGIN:VEVENT',
    `UID:${record.uid}@calendar.tatkhalsa.in`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(record.summary)}`,
    `DESCRIPTION:${escapeIcsText(record.description)}`,
    `CATEGORIES:${escapeIcsText(record.categories)}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ].join('\r\n');
}

function isHistoricalEventSelected(ev: HistoricalEvent, options: IcsExportOptions): boolean {
  if (ev.category === 'gurpurab') return options.includeGurpurabs;
  if (ev.category === 'shaheedi') return options.includeShaheedi;
  if (ev.category === 'khalsa') return options.includeKhalsa;
  if (ev.category === 'barsi') return options.includeBarsis;
  return false;
}

function formatDailyLunarClause(
  lunar: ReturnType<typeof getLunarInfoCached>,
  lang: IcsExportOptions['language'],
): string {
  if (lang === 'pa') {
    if (lunar.isPuranmashi) return `${lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ`;
    if (lunar.isMasya) return `${lunar.lunarMonthPa} ਮੱਸਿਆ`;
    return `${lunar.lunarMonthPa} ${lunar.pakshPa} ${toGurmukhiNumerals(lunar.pakshDay)} (${lunar.tithiNamePa})`;
  }
  if (lunar.isPuranmashi) return `${lunar.lunarMonthEn} Puranmashi`;
  if (lunar.isMasya) return `${lunar.lunarMonthEn} Masya`;
  return `${lunar.lunarMonthEn} ${lunar.paksh} ${lunar.pakshDay} (${lunar.tithiNameEn})`;
}

/** Collect deterministic calendar records for ICS download, static feeds, or Google Calendar sync. */
export function collectJantriIcsRecords(options: IcsExportOptions): {
  records: IcsRecord[];
  sambats: number[];
} {
  const records: IcsRecord[] = [];
  const isPa = options.language === 'pa';
  const isBi = options.language === 'bi';
  const range = resolveDateRangeForScope(options.sambatScope);
  const sambatSet = new Set(range.sambats);

  // Gather historical/projected events across all Sambats in scope
  const allScopeEvents: HistoricalEvent[] = [];
  const selectedEventsByDate = new Map<string, HistoricalEvent[]>();
  for (const sambat of range.sambats) {
    const yearEvents = getAllEventsForSambat(sambat);
    for (const ev of yearEvents) {
      if (!isHistoricalEventSelected(ev, options)) continue;
      allScopeEvents.push(ev);
      const list = selectedEventsByDate.get(ev.date) ?? [];
      list.push(ev);
      selectedEventsByDate.set(ev.date, list);
    }
  }

  // Index selected personal Desi dates by Gregorian ISO date
  const personalByDate = new Map<string, PersonalDesiDate[]>();
  if (options.includePersonalDates && options.personalDates && options.personalDates.length > 0) {
    for (const pd of options.personalDates) {
      const occurrences = resolveGregorianOccurrencesForPersonalDate(pd, options.sambatScope);
      for (const occ of occurrences) {
        if (occ.isoDate < range.start || occ.isoDate > range.end) continue;
        const list = personalByDate.get(occ.isoDate) ?? [];
        list.push(pd);
        personalByDate.set(occ.isoDate, list);
      }
    }
  }

  if (options.includeDaily) {
    let cursor = range.start;
    while (cursor <= range.end) {
      const solar = getBikramiSolarDate(cursor);
      const lunar = getLunarInfoCached(cursor);
      const dayEvents = selectedEventsByDate.get(cursor) ?? [];
      const dayPersonal = personalByDate.get(cursor) ?? [];
      const tithiDual = formatDualTime(lunar.tithiEndsAtUtc, 'Asia/Kolkata');

      const solarBaseEn = `${solar.day} ${solar.monthMeta.nameEn} ${solar.sambat}`;
      const solarBasePa = `${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa} ${toGurmukhiNumerals(solar.sambat)}`;
      const lunarClauseEn = formatDailyLunarClause(lunar, 'en');
      const lunarClausePa = formatDailyLunarClause(lunar, 'pa');

      const highlights: string[] = [];
      const categories = new Set<string>(['Tat Khalsa Puratan Jantri', 'Daily Bikrami']);

      if (options.includeSangrands && solar.isSangrand) {
        highlights.push(
          isPa ? `${solar.monthMeta.namePa} ਸੰਗਰਾਂਦ` : `${solar.monthMeta.nameEn} Sangrand`,
        );
        categories.add('Sangrand');
      }
      if (options.includePuranmashi && lunar.isPuranmashi) {
        categories.add('Puranmashi');
      }
      if (options.includeMasya && lunar.isMasya) {
        categories.add('Masya');
      }
      for (const ev of dayEvents) {
        highlights.push(isPa ? ev.shortLabelPa : ev.shortLabelEn);
        categories.add(ev.category.toUpperCase());
      }
      for (const pd of dayPersonal) {
        const safeTitle = sanitizePersonalIcsField(pd.title) || 'Personal Desi Date';
        highlights.push(`${safeTitle} (${getPersonalDateKindLabel(pd.kind, isPa)})`);
        categories.add('Personal Desi Date');
      }

      const baseSummary = isPa
        ? `${solarBasePa} · ${lunarClausePa}`
        : isBi
          ? `${solarBaseEn} · ${lunarClauseEn} (${solarBasePa})`
          : `${solarBaseEn} · ${lunarClauseEn}`;

      const summary =
        highlights.length > 0 ? `${baseSummary} — ${highlights.join(' · ')}` : baseSummary;

      const descLines: string[] = [
        `Desi Solar Date: ${solar.day} ${solar.monthMeta.nameEn}, Bikrami Sambat ${solar.sambat} (${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(solar.sambat)})`,
        `Lunar Tithi: ${lunar.lunarMonthEn} ${lunar.paksh} ${lunar.pakshDay} (${lunar.tithiNameEn}) · ${lunar.lunarMonthPa} ${lunar.pakshPa} ${toGurmukhiNumerals(lunar.pakshDay)} (${lunar.tithiNamePa})`,
        `Tithi ends (Sri Anandpur Sahib IST): ${tithiDual.amritsarTime}, ${tithiDual.amritsarDate}`,
      ];

      if (solar.isSangrand) {
        const sankrantiDual = formatDualTime(solar.sankrantiUtc, 'Asia/Kolkata');
        descLines.push(
          `Sangrand: 1 ${solar.monthMeta.nameEn} (${solar.monthMeta.namePa} ਸੰਗਰਾਂਦ) · Sankranti at ${sankrantiDual.amritsarTime}, ${sankrantiDual.amritsarDate} IST`,
        );
      }

      for (const ev of dayEvents) {
        const citationsLine = ev.citations
          .map((c) => `${c.sourceEn} (${c.referenceEn})`)
          .join(' | ');
        const calRuleEn =
          ev.calendarType === 'modern_gregorian'
            ? 'Rule: Fixed Gregorian Date (New Style)'
            : ev.calendarType === 'solar_parvishta'
              ? 'Rule: Fixed Desi Solar Parvishta (Sankranti)'
              : ev.calendarType === 'commemorative_unrecorded'
                ? 'Rule: Exact Tithi Unrecorded in Puratan Sources — Commemorative Remembrance'
                : 'Rule: Puratan Bikrami Lunar Tithi';
        const verificationLine =
          ev.verificationStatus === 'traditional-unverified'
            ? ['Verification: Traditional — not verified']
            : ev.verificationStatus === 'conflict'
              ? [
                  `Verification: Date conflict — needs verification${ev.conflictNoteEn ? ` — ${ev.conflictNoteEn}` : ''}`,
                ]
              : [];
        descLines.push(
          '',
          `${ev.titleEn} / ${ev.titlePa}`,
          `${ev.tithiRuleEn} · ${calRuleEn}`,
          ...verificationLine,
          ev.summaryEn,
          ...(ev.puratanVariantNote ? [`Puratan Variant: ${ev.puratanVariantNote}`] : []),
          ...(citationsLine ? [`Sources: ${citationsLine}`] : []),
        );
      }

      for (const pd of dayPersonal) {
        const safeTitle = sanitizePersonalIcsField(pd.title) || 'Personal Desi Date';
        const safeNotes = sanitizePersonalIcsField(pd.notes);
        descLines.push(
          '',
          `My Desi Date: ${safeTitle} (${getPersonalDateKindLabel(pd.kind, false)})`,
          ...(safeNotes ? [safeNotes] : []),
        );
      }

      descLines.push('', 'https://calendar.tatkhalsa.in/');

      records.push({
        uid: `daily-${cursor}`,
        date: cursor,
        summary,
        description: descLines.join('\n'),
        categories: Array.from(categories).join(','),
      });

      cursor = addDaysIso(cursor, 1);
    }
  } else {
    // 1. Sangrands across selected Sambats
    if (options.includeSangrands) {
      for (const sambat of range.sambats) {
        const spans = getSolarMonthSpansForSambat(sambat);
        for (const span of spans) {
          const meta = getBikramiMonthMeta(span.monthId);
          const prose = getBikramiMonthProse(span.monthId);
          const sankrantiDual = formatDualTime(span.sankrantiUtc, 'Asia/Kolkata');
          records.push({
            uid: `sangrand-${span.sambat}-${meta.key}-${span.startDate}`,
            date: span.startDate,
            summary: isBi
              ? `${meta.nameEn} Sangrand / ${meta.namePa} ਸੰਗਰਾਂਦ · 1 ${meta.nameEn}, Sambat ${span.sambat}`
              : isPa
                ? `${meta.namePa} ਸੰਗਰਾਂਦ · ੧ ${meta.namePa} ਸੰਮਤ ${toGurmukhiNumerals(span.sambat)}`
                : `${meta.nameEn} Sangrand · 1 ${meta.nameEn}, Sambat ${span.sambat}`,
            description: isPa
              ? `ਪੁਰਾਤਨ ਬਿਕ੍ਰਮੀ ਸੰਗਰਾਂਦ (${prose.barahMahaRefPa})। ਸੰਕ੍ਰਾਂਤੀ (ਸ੍ਰੀ ਅਨੰਦਪੁਰ ਸਾਹਿਬ IST): ${sankrantiDual.amritsarTime}, ${sankrantiDual.amritsarDate}। ਬਾਰਹ ਮਾਹਾ: ${meta.pothiUrl}\nhttps://calendar.tatkhalsa.in/`
              : `Puratan Bikrami Sangrand (${prose.barahMahaRefEn}). Sankranti (Sri Anandpur Sahib IST): ${sankrantiDual.amritsarTime}, ${sankrantiDual.amritsarDate}. Read Barah Maha: ${meta.pothiUrl}\nhttps://calendar.tatkhalsa.in/`,
            categories: 'Sangrand,Tat Khalsa Puratan Jantri',
          });
        }
      }
    }

    // 2. Puranmashi & Masya across selected Sambat scope
    if (options.includePuranmashi || options.includeMasya) {
      let cursor = range.start;
      while (cursor <= range.end) {
        const solar = getBikramiSolarDate(cursor);
        if (sambatSet.has(solar.sambat)) {
          const lunar = getLunarInfoCached(cursor);
          const tithiDual = formatDualTime(lunar.tithiEndsAtUtc, 'Asia/Kolkata');
          if (options.includePuranmashi && lunar.isPuranmashi) {
            records.push({
              uid: `puranmashi-${cursor}`,
              date: cursor,
              summary: isBi
                ? `${lunar.lunarMonthEn} Puranmashi / ${lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ (${solar.day} ${solar.monthMeta.nameEn})`
                : isPa
                  ? `${lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ (${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa})`
                  : `${lunar.lunarMonthEn} Puranmashi (${solar.day} ${solar.monthMeta.nameEn})`,
              description: isPa
                ? `ਪੁਰਾਤਨ ਬਿਕ੍ਰਮੀ ਚੰਦਰ ਤਿਥੀ: ${lunar.lunarMonthPa} ਸੁਦੀ ੧੫ (ਪੂਰਨਮਾਸ਼ੀ)। ਸੂਰਜੀ ਤਾਰੀਖ਼: ${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(solar.sambat)}। ਤਿਥੀ ਸਮਾਪਤੀ (ਸ੍ਰੀ ਅਨੰਦਪੁਰ ਸਾਹਿਬ IST): ${tithiDual.amritsarTime}, ${tithiDual.amritsarDate}\nhttps://calendar.tatkhalsa.in/`
                : `Puratan Bikrami Lunar Tithi: ${lunar.lunarMonthEn} Sudhi 15 (Puranmashi). Solar Date: ${solar.day} ${solar.monthMeta.nameEn}, Sambat ${solar.sambat}. Tithi ends (Sri Anandpur Sahib IST): ${tithiDual.amritsarTime}, ${tithiDual.amritsarDate}\nhttps://calendar.tatkhalsa.in/`,
              categories: 'Puranmashi,Tat Khalsa Puratan Jantri',
            });
          }
          if (options.includeMasya && lunar.isMasya) {
            records.push({
              uid: `masya-${cursor}`,
              date: cursor,
              summary: isBi
                ? `${lunar.lunarMonthEn} Masya / ${lunar.lunarMonthPa} ਮੱਸਿਆ (${solar.day} ${solar.monthMeta.nameEn})`
                : isPa
                  ? `${lunar.lunarMonthPa} ਮੱਸਿਆ (${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa})`
                  : `${lunar.lunarMonthEn} Masya (${solar.day} ${solar.monthMeta.nameEn})`,
              description: isPa
                ? `ਪੁਰਾਤਨ ਬਿਕ੍ਰਮੀ ਚੰਦਰ ਤਿਥੀ: ${lunar.lunarMonthPa} ਵਦੀ ੧੫ (ਮੱਸਿਆ)। ਸੂਰਜੀ ਤਾਰੀਖ਼: ${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(solar.sambat)}। ਤਿਥੀ ਸਮਾਪਤੀ (ਸ੍ਰੀ ਅਨੰਦਪੁਰ ਸਾਹਿਬ IST): ${tithiDual.amritsarTime}, ${tithiDual.amritsarDate}\nhttps://calendar.tatkhalsa.in/`
                : `Puratan Bikrami Lunar Tithi: ${lunar.lunarMonthEn} Vadhi 15 (Masya). Solar Date: ${solar.day} ${solar.monthMeta.nameEn}, Sambat ${solar.sambat}. Tithi ends (Sri Anandpur Sahib IST): ${tithiDual.amritsarTime}, ${tithiDual.amritsarDate}\nhttps://calendar.tatkhalsa.in/`,
              categories: 'Masya,Tat Khalsa Puratan Jantri',
            });
          }
        }
        cursor = addDaysIso(cursor, 1);
      }
    }

    // 3. Gurpurabs, Shaheedi Divases, Khalsa/Sampardai events, and Barsis
    for (const ev of allScopeEvents) {
      const solar = getBikramiSolarDate(ev.date);
      const citationsLine = ev.citations
        .map((c) => (isPa ? `${c.sourcePa} (${c.referencePa})` : `${c.sourceEn} (${c.referenceEn})`))
        .join(' | ');

      let ruleLineEn = '';
      let ruleLinePa = '';
      if (ev.calendarType === 'lunar_tithi') {
        const lunar = getLunarInfoCached(ev.date);
        const tithiDual = formatDualTime(lunar.tithiEndsAtUtc, 'Asia/Kolkata');
        ruleLineEn = `Tithi ends (Sri Anandpur Sahib IST): ${tithiDual.amritsarTime}, ${tithiDual.amritsarDate}`;
        ruleLinePa = `ਤਿਥੀ ਸਮਾਪਤੀ (ਸ੍ਰੀ ਅਨੰਦਪੁਰ ਸਾਹਿਬ IST): ${tithiDual.amritsarTime}, ${tithiDual.amritsarDate}`;
      } else if (ev.calendarType === 'solar_parvishta') {
        ruleLineEn = 'Rule: Fixed Desi Solar Parvishta (Surya Siddhanta Sankranti)';
        ruleLinePa = 'ਨਿਯਮ: ਨਿਸ਼ਚਿਤ ਦੇਸੀ ਸੂਰਜੀ ਪਰਵਿਸ਼ਟਾ (ਸੂਰਜ ਸਿਧਾਂਤ ਸੰਕ੍ਰਾਂਤੀ)';
      } else if (ev.calendarType === 'modern_gregorian') {
        ruleLineEn = 'Rule: Fixed Gregorian Historical Date (New Style)';
        ruleLinePa = 'ਨਿਯਮ: ਨਿਸ਼ਚਿਤ ਗ੍ਰੈਗੋਰੀਅਨ ਇਤਿਹਾਸਕ ਮਿਤੀ (ਨਵਾਂ ਸਟਾਈਲ)';
      } else {
        ruleLineEn = 'Rule: Exact Tithi Unrecorded in Puratan Sources — Commemorative Remembrance';
        ruleLinePa = 'ਨਿਯਮ: ਪੁਰਾਤਨ ਸਰੋਤਾਂ ਵਿੱਚ ਸਹੀ ਤਿਥੀ ਅਣਲਿਖਤ — ਯਾਦਗਾਰੀ ਦਿਹਾੜਾ';
      }

      const verificationLineEn =
        ev.verificationStatus === 'traditional-unverified'
          ? ['Verification: Traditional — not verified']
          : ev.verificationStatus === 'conflict'
            ? [
                `Verification: Date conflict — needs verification${ev.conflictNoteEn ? ` — ${ev.conflictNoteEn}` : ''}`,
              ]
            : [];
      const verificationLinePa =
        ev.verificationStatus === 'traditional-unverified'
          ? ['ਪ੍ਰਮਾਣਿਕਤਾ: Traditional — not verified (ਪਰੰਪਰਿਕ — ਅਪ੍ਰਮਾਣਿਤ)']
          : ev.verificationStatus === 'conflict'
            ? [
                `ਪ੍ਰਮਾਣਿਕਤਾ: ਮਿਤੀ ਮਤਭੇਦ — ਪੜਤਾਲ ਲੋੜੀਂਦੀ${ev.conflictNotePa ? ` — ${ev.conflictNotePa}` : ''}`,
              ]
            : [];

      const descLines = isPa
        ? [
            `${toGurmukhiNumerals(solar.day)} ${solar.monthMeta.namePa} ${toGurmukhiNumerals(solar.sambat)} · ${ev.tithiRulePa}`,
            ruleLinePa,
            ...verificationLinePa,
            ev.summaryPa,
            ...(ev.puratanVariantNotePa ? [`ਪੁਰਾਤਨ ਪਾਠਾਂਤਰ: ${ev.puratanVariantNotePa}`] : []),
            ...(citationsLine ? [`ਹਵਾਲੇ: ${citationsLine}`] : []),
            'https://calendar.tatkhalsa.in/',
          ]
        : [
            `${solar.day} ${solar.monthMeta.nameEn} ${solar.sambat} · ${ev.tithiRuleEn}`,
            ruleLineEn,
            ...verificationLineEn,
            ev.summaryEn,
            ...(ev.puratanVariantNote ? [`Puratan Variant: ${ev.puratanVariantNote}`] : []),
            ...(citationsLine ? [`Sources: ${citationsLine}`] : []),
            'https://calendar.tatkhalsa.in/',
          ];

      records.push({
        uid: `event-${ev.id}`,
        date: ev.date,
        summary: isBi ? `${ev.titleEn} · ${ev.titlePa}` : isPa ? ev.titlePa : ev.titleEn,
        description: descLines.join('\n'),
        categories: `${ev.category.toUpperCase()},Tat Khalsa Puratan Jantri`,
      });
    }

    // 4. Personal Desi/Bikrami Family Dates
    if (options.includePersonalDates && options.personalDates && options.personalDates.length > 0) {
      for (const pd of options.personalDates) {
        const meta = getBikramiMonthMeta(pd.monthId);
        const occurrences = resolveGregorianOccurrencesForPersonalDate(pd, options.sambatScope);
        for (const occ of occurrences) {
          if (occ.isoDate < range.start || occ.isoDate > range.end) continue;
          const kindLabel = getPersonalDateKindLabel(pd.kind, isPa);
          const safeTitle = sanitizePersonalIcsField(pd.title) || 'Personal Desi Date';
          const safeNotes = sanitizePersonalIcsField(pd.notes);
          records.push({
            uid: `personal-${pd.id}-${occ.sambat}`,
            date: occ.isoDate,
            summary: isPa
              ? `${safeTitle} (${kindLabel}) · ${toGurmukhiNumerals(occ.actualDay)} ${meta.namePa}`
              : `${safeTitle} (${kindLabel}) · ${occ.actualDay} ${meta.nameEn}`,
            description: [
              isPa
                ? `ਮੇਰੀ ਦੇਸੀ ਤਾਰੀਖ਼: ${toGurmukhiNumerals(occ.actualDay)} ${meta.namePa}, ਸੰਮਤ ${toGurmukhiNumerals(occ.sambat)}`
                : `Personal Desi Date: ${occ.actualDay} ${meta.nameEn}, Sambat ${occ.sambat}`,
              ...(safeNotes ? [safeNotes] : []),
              'https://calendar.tatkhalsa.in/',
            ].join('\n'),
            categories: 'Personal Desi Date,Tat Khalsa Puratan Jantri',
          });
        }
      }
    }
  }

  records.sort((a, b) => a.date.localeCompare(b.date));
  return {records, sambats: range.sambats};
}

/** Generate a complete RFC 5545 .ics string based on selected Jantri event categories and Sambat scope. */
export function generateJantriIcs(
  options: IcsExportOptions,
  now: Date = new Date(),
): {
  content: string;
  eventCount: number;
} {
  const dtStamp = formatUtcStamp(now);
  const isPa = options.language === 'pa';
  const {records, sambats} = collectJantriIcsRecords(options);

  const scopeLabelEn =
    sambats.length === 1
      ? `Sambat ${sambats[0]}`
      : `Sambat ${sambats[0]}–${sambats[sambats.length - 1]}`;
  const scopeLabelPa =
    sambats.length === 1
      ? `ਸੰਮਤ ${toGurmukhiNumerals(sambats[0])}`
      : `ਸੰਮਤ ${toGurmukhiNumerals(sambats[0])}–${toGurmukhiNumerals(sambats[sambats.length - 1])}`;

  const header = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tatkhalsa Foundation//Tat Khalsa Puratan Jantri//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${isPa ? `ਤੱਤਖ਼ਾਲਸਾ ਪੁਰਾਤਨ ਜੰਤਰੀ (${scopeLabelPa})` : `Tat Khalsa Puratan Jantri (${scopeLabelEn})`}`,
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  const body = records.map((r) => renderVEvent(r, dtStamp));
  const content = [...header, ...body, 'END:VCALENDAR', ''].join('\r\n');

  return {content, eventCount: records.length};
}

/** Generate a single-date .ics export for a selected Jantri day. */
export function generateSingleDayIcs(
  isoDate: string,
  title: string,
  description: string,
  now: Date = new Date(),
): string {
  const dtStamp = formatUtcStamp(now);
  const eventBlock = renderVEvent(
    {
      uid: `day-${isoDate}`,
      date: isoDate,
      summary: title,
      description: `${description}\nhttps://calendar.tatkhalsa.in/`,
      categories: 'Tat Khalsa Puratan Jantri',
    },
    dtStamp,
  );
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tatkhalsa Foundation//Tat Khalsa Puratan Jantri//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    eventBlock,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
