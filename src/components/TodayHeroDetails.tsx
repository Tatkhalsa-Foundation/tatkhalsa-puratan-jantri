import {ArrowUpRight} from 'lucide-react';
import React from 'react';
import {getBikramiMonthProse} from '../data/bikramiMonthProse';
import type {JantriDay, LanguageMode, UpcomingMilestone} from '../data/types';
import {
  formatGregorianDate,
  formatNum,
  toGurmukhiNumerals,
} from '../utils/bikramiCore';
import {formatDualTime} from '../utils/dualTime';

interface TodayHeroDetailsProps {
  today: JantriDay;
  milestoneList: UpcomingMilestone[];
  lang: LanguageMode;
  onJumpToDate: (isoDate: string) => void;
}

export const TodayHeroDetails: React.FC<TodayHeroDetailsProps> = ({
  today,
  milestoneList,
  lang,
  onJumpToDate,
}) => {
  const isPa = lang === 'pa';
  const isBi = lang === 'bi';
  const tithiDual = formatDualTime(today.lunar.tithiEndsAtUtc);
  const monthProse = getBikramiMonthProse(today.solar.monthId);
  const illuminationPct = Math.round(today.lunar.illumination * 100);

  const formatCountdown = (days: number) => {
    if (days === 0) return isPa ? 'ਅੱਜ' : isBi ? 'Today · ਅੱਜ' : 'Today';
    if (days === 1) return isPa ? 'ਕੱਲ੍ਹ (੧ ਦਿਨ)' : isBi ? 'Tomorrow · ਕੱਲ੍ਹ' : 'Tomorrow (1 day)';
    return isPa
      ? `${formatNum(days, 'pa')} ਦਿਨਾਂ ਵਿੱਚ`
      : isBi
        ? `In ${days}d · ${toGurmukhiNumerals(days)} ਦਿਨ`
        : `In ${days} days`;
  };

  const milestoneHelper = (m: UpcomingMilestone) => {
    if (m.kind === 'sangrand') {
      return isPa
        ? `${m.titlePa} (ਮਹੀਨੇ ਦਾ ਆਰੰਭ)`
        : isBi
          ? `${m.titleEn} (Month Start) · ${m.titlePa}`
          : `${m.titleEn} (Month Start)`;
    }
    if (m.kind === 'puranmashi') {
      return isPa
        ? `${m.titlePa} (ਪੂਰਾ ਚੰਨ)`
        : isBi
          ? `${m.titleEn} (Full Moon) · ${m.titlePa}`
          : `${m.titleEn} (Full Moon)`;
    }
    return isPa
      ? `${m.titlePa} (ਅਮਾਵਸਿਆ)`
      : isBi
        ? `${m.titleEn} (New Moon) · ${m.titlePa}`
        : `${m.titleEn} (New Moon)`;
  };

  return (
    <div
      data-testid="more-details-panel"
      className="mt-3 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* Left: Barah Maha Quote + Dual-Time Tithi Transition */}
      <div className="lg:col-span-7 space-y-4">
        <div className="space-y-1.5">
          <p className="font-gurmukhi text-base text-[var(--text-primary)] leading-relaxed">
            {monthProse.barahMahaOpeningPa}
          </p>
          {!isPa && (
            <p className="text-xs sm:text-sm italic text-[var(--text-muted)]">
              {monthProse.barahMahaOpeningTranslit}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-[var(--text-faint)]">
              {isPa ? monthProse.barahMahaRefPa : monthProse.barahMahaRefEn}
            </span>
            <a
              href={today.solar.monthMeta.pothiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary-text)] hover:underline underline-offset-4"
            >
              <span>{isPa ? 'ਬਾਰਹ ਮਾਹਾ ਪੜ੍ਹੋ' : 'Read Barah Maha'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
          <div className="space-y-0.5">
            <p className="font-semibold text-[var(--text-heading)]">
              {isPa ? 'ਤਿਥੀ ਸਮਾਪਤੀ (ਅਨੰਦਪੁਰ ਸਾਹਿਬ IST)' : 'Tithi Transition (Sri Anandpur Sahib IST)'}
            </p>
            <p className="font-mono-tabular">
              {tithiDual.amritsarTime}, {tithiDual.amritsarDate}
            </p>
          </div>
          <div className="space-y-0.5 sm:border-l sm:border-[var(--border-subtle)] sm:pl-4">
            <p className="font-semibold text-[var(--text-heading)]">
              {isPa ? 'ਤੁਹਾਡਾ ਸਥਾਨਕ ਸਮਾਂ' : `Your Local Time (${tithiDual.localTimeZoneName})`}
            </p>
            <p className="font-mono-tabular">
              {tithiDual.isSameZone
                ? isPa
                  ? 'ਸ੍ਰੀ ਅਨੰਦਪੁਰ ਸਾਹਿਬ (IST) ਸਮਾਨ'
                  : 'Aligned with Sri Anandpur Sahib (IST)'
                : `${tithiDual.localTime}, ${tithiDual.localDate}`}
            </p>
            <p className="font-mono-tabular text-[var(--text-faint)]">
              {today.lunar.paksh === 'Sudhi'
                ? isPa
                  ? `ਵਧਦਾ ਚੰਨ · ${toGurmukhiNumerals(illuminationPct)}% ਚਾਨਣ`
                  : `Waxing · ${illuminationPct}% illuminated`
                : isPa
                  ? `ਘਟਦਾ ਚੰਨ · ${toGurmukhiNumerals(illuminationPct)}% ਚਾਨਣ`
                  : `Waning · ${illuminationPct}% illuminated`}
            </p>
          </div>
        </div>
      </div>

      {/* Right: Upcoming Milestones (Sangrand, Puranmashi, Masya) */}
      <div className="lg:col-span-5 border-t border-[var(--border-subtle)] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
        <h2 className="text-xs font-semibold text-[var(--text-muted)] pb-2 border-b border-[var(--border-subtle)]">
          {isPa
            ? 'ਆਉਣ ਵਾਲੇ ਮੁੱਖ ਦਿਹਾੜੇ (ਗਿਣਤੀ)'
            : isBi
              ? 'Upcoming Milestones · ਆਉਣ ਵਾਲੇ ਮੁੱਖ ਦਿਹਾੜੇ'
              : 'Upcoming Luni-Solar Milestones'}
        </h2>
        <ul className="divide-y divide-[var(--border-divider)]">
          {milestoneList.map((m) => (
            <li key={m.kind}>
              <button
                type="button"
                onClick={() => onJumpToDate(m.isoDate)}
                className="w-full min-h-[46px] py-2 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] -mx-2 px-2 rounded-md transition-colors cursor-pointer group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary-text)] truncate">
                    {milestoneHelper(m)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {formatGregorianDate(m.isoDate, lang, false)}
                    <span aria-hidden="true"> · </span>
                    {isPa ? m.bikramiLabelPa : m.bikramiLabelEn}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                    m.kind === 'puranmashi'
                      ? 'text-[var(--accent-gold-text)]'
                      : m.kind === 'sangrand'
                        ? 'text-[var(--accent-primary-text)]'
                        : 'text-[var(--text-heading)]'
                  }`}
                >
                  {formatCountdown(m.daysRemaining)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
