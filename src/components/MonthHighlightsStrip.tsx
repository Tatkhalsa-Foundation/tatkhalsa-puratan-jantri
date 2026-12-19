import {ChevronRight} from 'lucide-react';
import React from 'react';
import {GREGORIAN_MONTHS} from '../data/sambatData';
import type {JantriDay, LanguageMode, PersonalDesiDate} from '../data/types';
import {formatGregorianDate, toGurmukhiNumerals} from '../utils/bikramiCore';
import {getPersonalDateKindLabel, getPersonalDatesForSolarDay} from '../utils/personalDates';
import {MoonPhaseIcon} from './MoonPhaseIcon';

interface MonthHighlightsStripProps {
  isSolarMode: boolean;
  isPa: boolean;
  isBi: boolean;
  lang: LanguageMode;
  year: number;
  monthIndex0: number;
  currentSolarNameEn: string;
  currentSolarNamePa: string;
  currentSolarSambat: number;
  inMonthHighlights: JantriDay[];
  personalDates: PersonalDesiDate[];
  onSelectDay: (day: JantriDay) => void;
}

export const MonthHighlightsStrip: React.FC<MonthHighlightsStripProps> = ({
  isSolarMode,
  isPa,
  isBi,
  lang,
  year,
  monthIndex0,
  currentSolarNameEn,
  currentSolarNamePa,
  currentSolarSambat,
  inMonthHighlights,
  personalDates,
  onSelectDay,
}) => (
  <div className="border-t border-[var(--border-subtle)] pt-5 min-h-[260px]">
    <div className="flex items-baseline justify-between gap-4">
      <h3 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-heading)]">
        {isSolarMode
          ? isPa
            ? `${currentSolarNamePa} ਮਹੀਨੇ ਦੇ ਮੁੱਖ ਦਿਹਾੜੇ ਅਤੇ ਸੰਗਰਾਂਦ`
            : `Marked Dates & Colophons in ${currentSolarNameEn}, Sambat ${currentSolarSambat}`
          : isPa
            ? `${GREGORIAN_MONTHS[monthIndex0].pa} ਦੇ ਮੁੱਖ ਦਿਹਾੜੇ ਅਤੇ ਸੰਗਰਾਂਦ`
            : `Marked Dates & Colophons in ${GREGORIAN_MONTHS[monthIndex0].en} ${year}`}
      </h3>
      <span className="text-xs font-mono-tabular text-[var(--text-faint)] whitespace-nowrap">
        {isPa
          ? `${toGurmukhiNumerals(inMonthHighlights.length)} ਦਿਹਾੜੇ`
          : `${inMonthHighlights.length} marked`}
      </span>
    </div>

    {inMonthHighlights.length === 0 ? (
      <p className="mt-3 text-sm text-[var(--text-muted)]">
        {isPa
          ? 'ਇਸ ਫਿਲਟਰ ਅਧੀਨ ਇਸ ਮਹੀਨੇ ਕੋਈ ਖਾਸ ਦਿਹਾੜਾ ਨਹੀਂ ਹੈ। "ਸਭ" ਚੁਣੋ।'
          : 'No dates match this filter in the current month. Select "All" to view all lunar and solar markers.'}
      </p>
    ) : (
      <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
        {inMonthHighlights.map((day) => {
          const primaryEvent = day.events[0];
          const dayPersonal = getPersonalDatesForSolarDay(
            personalDates,
            day.solar.monthId,
            day.solar.day,
          );
          const heading = primaryEvent
            ? isPa
              ? primaryEvent.titlePa
              : isBi
                ? `${primaryEvent.titleEn} · ${primaryEvent.titlePa}`
                : primaryEvent.titleEn
            : dayPersonal.length > 0
              ? `${dayPersonal[0].title} (${getPersonalDateKindLabel(dayPersonal[0].kind, isPa)})`
              : day.solar.isSangrand
                ? isPa
                  ? `${day.solar.monthMeta.namePa} ਸੰਗਰਾਂਦ (ਮਹੀਨੇ ਦਾ ਆਰੰਭ)`
                  : `${day.solar.monthMeta.nameEn} Sangrand (Month Start)`
                : day.lunar.isPuranmashi
                  ? isPa
                    ? `${day.lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ (ਪੂਰਾ ਚੰਨ)`
                    : `${day.lunar.lunarMonthEn} Puranmashi (Full Moon)`
                  : isPa
                    ? `${day.lunar.lunarMonthPa} ਮੱਸਿਆ (ਅਮਾਵਸਿਆ)`
                    : `${day.lunar.lunarMonthEn} Masya (New Moon)`;

          const accentText = primaryEvent
            ? primaryEvent.category === 'shaheedi'
              ? 'text-[var(--accent-shaheedi)]'
              : primaryEvent.category === 'khalsa'
                ? 'text-[var(--text-heading)]'
                : primaryEvent.category === 'barsi'
                  ? 'text-[var(--accent-barsi)]'
                  : 'text-[var(--accent-primary-text)]'
            : dayPersonal.length > 0
              ? 'text-[var(--accent-personal)]'
              : day.lunar.isMasya
                ? 'text-[var(--text-heading)]'
                : day.lunar.isPuranmashi
                  ? 'text-[var(--accent-gold-text)]'
                  : 'text-[var(--accent-primary-text)]';

          return (
            <li key={day.isoDate}>
              <button
                type="button"
                onClick={() => onSelectDay(day)}
                data-testid={`marked-card-${day.isoDate}`}
                className="group w-full min-h-[72px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface)] hover:border-[var(--accent-gold)] hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] p-3.5 text-left transition-all flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className={`text-xs font-medium ${accentText}`}>
                    {isPa
                      ? `${toGurmukhiNumerals(day.solar.day)} ${day.solar.monthMeta.namePa}`
                      : `${day.solar.day} ${day.solar.monthMeta.nameEn}`}
                    <span aria-hidden="true"> · </span>
                    {formatGregorianDate(day.isoDate, lang, false)}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary-text)] leading-snug">
                    {heading}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {isPa
                      ? `${day.lunar.lunarMonthPa} ${day.lunar.shortTithiPa}`
                      : `${day.lunar.lunarMonthEn} ${day.lunar.shortTithiEn}`}
                  </p>
                  {primaryEvent?.verificationStatus === 'conflict' && (
                    <p className="mt-1 inline-flex items-center rounded-sm border border-amber-700/40 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:text-amber-200">
                      {isPa ? 'ਮਿਤੀ ਮਤਭੇਦ — ਪੜਤਾਲ ਲੋੜੀਂਦੀ' : 'Date conflict — needs verification'}
                    </p>
                  )}
                  {primaryEvent?.verificationStatus === 'traditional-unverified' && (
                    <p className="mt-1 inline-flex items-center rounded-sm border border-[var(--border-strong)] bg-[var(--bg-surface-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                      Traditional — not verified
                    </p>
                  )}
                  {day.events.length > 1 && (
                    <p className="mt-0.5 text-[11px] font-medium text-[var(--accent-primary-text)]">
                      {isPa
                        ? `+${toGurmukhiNumerals(day.events.length - 1)} ਹੋਰ ${day.events.length - 1 === 1 ? 'ਦਿਹਾੜਾ' : 'ਦਿਹਾੜੇ'}`
                        : `+${day.events.length - 1} more observance${day.events.length - 1 === 1 ? '' : 's'}`}
                    </p>
                  )}
                  {primaryEvent && dayPersonal.length > 0 && (
                    <p className="mt-0.5 text-[11px] font-semibold text-[var(--accent-personal)]">
                      {dayPersonal.map((p) => p.title).join(' · ')}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end justify-between gap-2 shrink-0">
                  <MoonPhaseIcon
                    elongationDeg={day.lunar.elongationDeg}
                    size={22}
                    decorative
                    className="mt-0.5"
                  />
                  <ChevronRight
                    className="w-4 h-4 text-[var(--text-faint)] group-hover:text-[var(--accent-primary-text)] group-hover:translate-x-0.5 transition-all"
                    aria-hidden="true"
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);
