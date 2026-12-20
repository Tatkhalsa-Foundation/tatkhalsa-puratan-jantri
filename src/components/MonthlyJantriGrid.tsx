import {
  CalendarHeart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import React, {memo, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {getBikramiMonthMeta, GREGORIAN_MONTHS, WEEKDAYS} from '../data/sambatData';
import type {
  CalendarGridMode,
  EventCategory,
  JantriDay,
  LanguageMode,
  PersonalDesiDate,
} from '../data/types';
import {
  formatGregorianDate,
  formatNum,
  formatShortGregorian,
  getBikramiHeaderForGregorianMonth,
  getGregorianHeaderForSolarSpan,
  getSolarMonthSpanByYearMonth,
  getSolarMonthSpansForSambat,
  MAX_PERPETUAL_SAMBAT,
  MIN_PERPETUAL_SAMBAT,
  SUPPORTED_MAX_MONTH,
  SUPPORTED_MIN_MONTH,
  toGurmukhiNumerals,
} from '../utils/bikramiCore';
import {lazyWithRetry} from '../utils/lazyWithRetry';
import {getPersonalDateKindLabel, getPersonalDatesForSolarDay} from '../utils/personalDates';
import {scheduleIdle} from '../utils/scheduleIdle';
import {MoonPhaseIcon} from './MoonPhaseIcon';

const FilterExportPanel = lazyWithRetry(() =>
  import('./FilterExportPanel').then((m) => ({default: m.FilterExportPanel})),
);
const MonthHighlightsStrip = lazyWithRetry(() =>
  import('./MonthHighlightsStrip').then((m) => ({default: m.MonthHighlightsStrip})),
);

export type CalendarFilter = 'all' | 'gurpurab' | 'shaheedi' | 'khalsa' | 'barsi' | 'lunar';

interface MonthlyJantriGridProps {
  gridMode: CalendarGridMode;
  activeSambat: number;
  activeMonthId: number;
  year: number;
  monthIndex0: number;
  days: JantriDay[];
  todayIso: string;
  selectedIso: string;
  activeFilter: CalendarFilter;
  personalDates: PersonalDesiDate[];
  lang: LanguageMode;
  onChangeGridMode: (mode: CalendarGridMode) => void;
  onSelectSolarMonth: (sambat: number, monthId: number) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onJumpSambat: (sambat: number) => void;
  onSelectFilter: (filter: CalendarFilter) => void;
  onSelectDay: (day: JantriDay) => void;
  onOpenIcsModal: () => void;
  onOpenPersonalDates: () => void;
  onOpenPrintView: () => void;
}

const FILTER_OPTIONS: readonly {
  id: CalendarFilter;
  en: string;
  pa: string;
}[] = [
  {id: 'all', en: 'All', pa: 'ਸਭ'},
  {id: 'gurpurab', en: 'Gurpurabs', pa: 'ਗੁਰਪੁਰਬ'},
  {id: 'shaheedi', en: 'Shaheedi', pa: 'ਸ਼ਹੀਦੀ'},
  {id: 'khalsa', en: 'Khalsa & Colophons', pa: 'ਖ਼ਾਲਸਾ / ਹਵਾਲੇ'},
  {id: 'barsi', en: 'Barsis & Mahapurakhs', pa: 'ਬਰਸੀਆਂ / ਮਹਾਂਪੁਰਖ'},
  {id: 'lunar', en: 'Sangrand / Tithis', pa: 'ਸੰਗਰਾਂਦ / ਤਿਥੀਆਂ'},
];

function categoryTextClass(category: Exclude<EventCategory, 'sangrand' | 'lunar'>): string {
  if (category === 'gurpurab') {
    return 'text-[var(--accent-primary-text)] bg-[var(--accent-primary-tint)]';
  }
  if (category === 'shaheedi') {
    return 'text-[var(--accent-shaheedi)] bg-[var(--accent-shaheedi-tint)]';
  }
  if (category === 'barsi') {
    return 'text-[var(--accent-barsi)] bg-[var(--accent-barsi-tint)]';
  }
  return 'text-[var(--text-heading)] bg-[var(--accent-navy-tint)]';
}

function dayMatchesFilter(
  day: JantriDay,
  filter: CalendarFilter,
  _dayPersonalCount: number,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'lunar') {
    return (
      day.solar.isSangrand ||
      day.lunar.isPuranmashi ||
      day.lunar.isMasya ||
      day.lunar.isEkadashi ||
      day.lunar.isAshtami ||
      day.lunar.isPanchmi
    );
  }
  return day.events.some((e) => e.category === filter);
}

export const MonthlyJantriGrid: React.FC<MonthlyJantriGridProps> = memo(({
  gridMode,
  activeSambat,
  activeMonthId,
  year,
  monthIndex0,
  days,
  todayIso,
  selectedIso,
  activeFilter,
  personalDates,
  lang,
  onChangeGridMode,
  onSelectSolarMonth,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onJumpSambat,
  onSelectFilter,
  onSelectDay,
  onOpenIcsModal,
  onOpenPersonalDates,
  onOpenPrintView,
}) => {
  const isPa = lang === 'pa';
  const isBi = lang === 'bi';
  const isSolarMode = gridMode === 'solar';
  const [filterBarOpen, setFilterBarOpen] = useState(false);
  const [highlightsReady, setHighlightsReady] = useState(false);
  const touchStartRef = useRef<{x: number; y: number} | null>(null);

  useEffect(() => {
    return scheduleIdle(() => {
      setHighlightsReady(true);
    }, 600);
  }, []);

  const currentSolarSpan = useMemo(
    () => getSolarMonthSpanByYearMonth(activeSambat, activeMonthId),
    [activeSambat, activeMonthId],
  );
  const activeSambatSpans = useMemo(
    () => getSolarMonthSpansForSambat(activeSambat),
    [activeSambat],
  );
  const currentSolarMeta = getBikramiMonthMeta(currentSolarSpan.monthId);

  const primaryHeading = isSolarMode
    ? isPa
      ? `${currentSolarMeta.namePa} · ਸੰਮਤ ${toGurmukhiNumerals(currentSolarSpan.sambat)}`
      : isBi
        ? `${currentSolarMeta.nameEn} (${currentSolarMeta.namePa}) · Sambat ${currentSolarSpan.sambat}`
        : `${currentSolarMeta.nameEn} · Sambat ${currentSolarSpan.sambat}`
    : isPa
      ? `${GREGORIAN_MONTHS[monthIndex0].pa} ${toGurmukhiNumerals(year)}`
      : isBi
        ? `${GREGORIAN_MONTHS[monthIndex0].en} (${GREGORIAN_MONTHS[monthIndex0].pa}) ${year}`
        : `${GREGORIAN_MONTHS[monthIndex0].en} ${year}`;

  const secondarySubheading = isSolarMode
    ? `${getGregorianHeaderForSolarSpan(currentSolarSpan, lang)} · ${
        isPa
          ? `${toGurmukhiNumerals(currentSolarSpan.days)} ਸੂਰਜੀ ਦਿਨ`
          : `${currentSolarSpan.days} solar days`
      }`
    : getBikramiHeaderForGregorianMonth(year, monthIndex0, lang);

  const canGoPrev = isSolarMode
    ? activeSambat > MIN_PERPETUAL_SAMBAT || activeMonthId > 1
    : year > SUPPORTED_MIN_MONTH.year ||
      (year === SUPPORTED_MIN_MONTH.year && monthIndex0 > SUPPORTED_MIN_MONTH.monthIndex0);

  const canGoNext = isSolarMode
    ? activeSambat < MAX_PERPETUAL_SAMBAT || activeMonthId < 12
    : year < SUPPORTED_MAX_MONTH.year ||
      (year === SUPPORTED_MAX_MONTH.year && monthIndex0 < SUPPORTED_MAX_MONTH.monthIndex0);

  const activeSambatView = isSolarMode
    ? activeSambat
    : monthIndex0 >= 2
      ? year + 57
      : year + 56;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = {x: t.clientX, y: t.clientY};
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && canGoNext) {
        onNextMonth();
      } else if (dx > 0 && canGoPrev) {
        onPrevMonth();
      }
    }
  };

  const inMonthHighlights = useMemo(() => {
    if (!highlightsReady) return [];
    return days.filter((d) => {
      if (!d.inCurrentGridMonth) return false;
      const personal = getPersonalDatesForSolarDay(personalDates, d.solar.monthId, d.solar.day);
      const hasMarker =
        d.events.length > 0 ||
        d.solar.isSangrand ||
        d.lunar.isPuranmashi ||
        d.lunar.isMasya ||
        personal.length > 0;
      return hasMarker && dayMatchesFilter(d, activeFilter, personal.length);
    });
  }, [highlightsReady, days, personalDates, activeFilter]);

  const activeFilterLabel = FILTER_OPTIONS.find((f) => f.id === activeFilter);

  return (
    <section aria-labelledby="monthly-jantri-heading" className="no-print space-y-4">
      {/* Compact Calendar-First Toolbar */}
      <div className="space-y-3 border-b border-[var(--border-subtle)] pb-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1 sm:space-y-0.5 min-w-0">
            <div className="flex items-center justify-between gap-2 sm:block min-w-0 min-h-[44px] sm:min-h-0">
              <h2
                id="monthly-jantri-heading"
                className={`font-display text-xl sm:text-3xl font-semibold text-[var(--text-heading)] leading-tight whitespace-nowrap truncate ${
                  isPa ? 'font-gurmukhi' : ''
                }`}
              >
                {primaryHeading}
              </h2>

              {/* Mobile-only bold < Today > inline with month heading */}
              <div className="inline-flex sm:hidden items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onPrevMonth}
                  disabled={!canGoPrev}
                  data-testid="prev-month-btn-mobile"
                  aria-label={isPa ? 'ਪਿਛਲਾ ਮਹੀਨਾ' : 'Previous month'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-heading)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onGoToday}
                  data-testid="today-btn-mobile"
                  className="min-h-[44px] px-3 text-xs font-semibold rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-heading)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPa ? 'ਅੱਜ' : 'Today'}
                </button>
                <button
                  type="button"
                  onClick={onNextMonth}
                  disabled={!canGoNext}
                  data-testid="next-month-btn-mobile"
                  aria-label={isPa ? 'ਅਗਲਾ ਮਹੀਨਾ' : 'Next month'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-heading)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="text-xs sm:text-sm font-medium text-[var(--accent-primary-text)] leading-5 min-h-[20px]">
              {secondarySubheading}
            </p>
          </div>

          {/* Primary Month Nav (Desktop) + Balanced + My Desi Dates & Filter & Export */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <div className="hidden sm:inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrevMonth}
                disabled={!canGoPrev}
                data-testid="prev-month-btn"
                aria-label={isPa ? 'ਪਿਛਲਾ ਮਹੀਨਾ' : 'Previous month'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-heading)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onGoToday}
                data-testid="today-btn"
                className="min-h-[44px] px-3.5 text-xs font-semibold rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-heading)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPa ? 'ਅੱਜ' : 'Today'}
              </button>
              <button
                type="button"
                onClick={onNextMonth}
                disabled={!canGoNext}
                data-testid="next-month-btn"
                aria-label={isPa ? 'ਅਗਲਾ ਮਹੀਨਾ' : 'Next month'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-heading)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenPersonalDates}
              data-testid="open-personal-dates-btn"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-2 text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--accent-personal)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarHeart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isPa
                  ? personalDates.length > 0
                    ? `+ ਮੇਰੀਆਂ ਤਾਰੀਖ਼ਾਂ (${toGurmukhiNumerals(personalDates.length)})`
                    : '+ ਮੇਰੀਆਂ ਤਾਰੀਖ਼ਾਂ'
                  : personalDates.length > 0
                    ? `+ My Desi Dates (${personalDates.length})`
                    : '+ My Desi Dates'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilterBarOpen((prev) => !prev)}
              aria-expanded={filterBarOpen}
              data-testid="filter-export-toggle"
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterBarOpen || activeFilter !== 'all'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-tint)] text-[var(--text-heading)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-heading)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-primary-text)] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isPa ? 'ਫਿਲਟਰ ਅਤੇ ਐਕਸਪੋਰਟ' : 'Filter & Export'}
                {activeFilter !== 'all' && activeFilterLabel
                  ? ` · ${isPa ? activeFilterLabel.pa : activeFilterLabel.en}`
                  : ''}
              </span>
              {filterBarOpen ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Filter & Export Panel (tucked away by default for clean mobile view) */}
        {filterBarOpen && (
          <Suspense
            fallback={
              <div className="min-h-[108px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-muted)]">
                {isPa ? 'ਫਿਲਟਰ ਲੋਡ ਹੋ ਰਹੇ ਹਨ…' : 'Loading filters…'}
              </div>
            }
          >
            <FilterExportPanel
              isSolarMode={isSolarMode}
              isPa={isPa}
              isBi={isBi}
              lang={lang}
              activeSambat={activeSambat}
              activeSambatView={activeSambatView}
              activeMonthId={activeMonthId}
              activeSambatSpans={activeSambatSpans}
              activeFilter={activeFilter}
              filterOptions={FILTER_OPTIONS}
              onChangeGridMode={onChangeGridMode}
              onJumpSambat={onJumpSambat}
              onSelectSolarMonth={onSelectSolarMonth}
              onSelectFilter={onSelectFilter}
              onOpenIcsModal={onOpenIcsModal}
              onOpenPrintView={onOpenPrintView}
            />
          </Suspense>
        )}
      </div>

      {/* Plain-Language Legend (Fixed 2-col mobile layout prevents font-load wrapping CLS) */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-2.5 sm:gap-x-4 gap-y-1.5 min-h-[60px] sm:min-h-[20px] text-xs leading-4 text-[var(--text-muted)]">
        <span className="col-span-2 sm:col-span-1 inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          <span>
            {isPa ? 'ਗੁਰਪੁਰਬ · ਸੰਗਰਾਂਦ (ਮਹੀਨੇ ਦਾ ਆਰੰਭ)' : 'Gurpurab · Sangrand (Month Start)'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <MoonPhaseIcon elongationDeg={180} size={13} decorative className="shrink-0" />
          <span>{isPa ? 'ਪੂਰਨਮਾਸ਼ੀ (ਪੂਰਾ ਚੰਨ)' : 'Puranmashi (Full Moon)'}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <MoonPhaseIcon elongationDeg={0} size={13} decorative className="shrink-0" />
          <span>{isPa ? 'ਮੱਸਿਆ (ਅਮਾਵਸਿਆ)' : 'Masya (New Moon)'}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2.5 w-2.5 rounded-xs bg-[var(--accent-shaheedi)] shrink-0" aria-hidden="true" />
          <span>{isPa ? 'ਸ਼ਹੀਦੀ ਦਿਵਸ' : 'Shaheedi'}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2.5 w-2.5 rounded-xs bg-[var(--accent-personal)] shrink-0" aria-hidden="true" />
          <span>{isPa ? 'ਮੇਰੀਆਂ ਦੇਸੀ ਤਾਰੀਖ਼ਾਂ' : 'My Desi Dates'}</span>
        </span>
      </div>

      {/* 7-Column Puratan Jantri Calendar Grid (Touch Swipe Enabled + CLS Min-Height Reserved) */}
      <div
        data-testid="calendar-grid-container"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="min-h-[430px] sm:min-h-[660px] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] touch-pan-y"
      >
        {/* Weekday Headers */}
        <div className="grid grid-cols-7 min-h-[37px] border-b border-[var(--border-subtle)] bg-[var(--grid-header-bg)] text-[var(--grid-header-text)]">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd.index}
              className="py-2.5 px-1 sm:px-3 text-center text-xs font-medium tracking-wide"
            >
              <span className="sm:hidden">{isPa ? wd.shortPa : wd.shortEn}</span>
              <span className="hidden sm:inline">
                {isPa ? wd.fullPa : `${wd.shortEn} · ${wd.shortPa}`}
              </span>
            </div>
          ))}
        </div>

        {/* Date Cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-divider)]">
          {days.map((day) => {
            const isToday = day.isoDate === todayIso;
            const isSelected = day.isoDate === selectedIso;
            const dayPersonal = getPersonalDatesForSolarDay(
              personalDates,
              day.solar.monthId,
              day.solar.day,
            );
            const matches = dayMatchesFilter(day, activeFilter, dayPersonal.length);
            const dimmedByFilter = activeFilter !== 'all' && !matches;
            const hasPrimaryEvent = day.events.length > 0;
            const hasPersonal = dayPersonal.length > 0;
            const showMoonIcon =
              day.lunar.isPuranmashi ||
              day.lunar.isMasya ||
              day.lunar.isEkadashi ||
              day.lunar.isAshtami ||
              day.lunar.isPanchmi;

            const cellAccessibleLabel = [
              isPa
                ? `${toGurmukhiNumerals(day.solar.day)} ${day.solar.monthMeta.namePa}`
                : `${day.solar.day} ${day.solar.monthMeta.nameEn}`,
              formatGregorianDate(day.isoDate, lang, true),
              isPa ? day.lunar.shortTithiPa : day.lunar.shortTithiEn,
              ...day.events.map((e) => (isPa ? e.shortLabelPa : e.shortLabelEn)),
              ...dayPersonal.map((p) => p.title),
            ].join(', ');

            const primaryNumeral = isSolarMode
              ? formatNum(day.solar.day, lang)
              : formatNum(day.gregorianDay, lang);

            const secondaryDateShort = isSolarMode
              ? formatShortGregorian(day, lang)
              : isPa
                ? `${toGurmukhiNumerals(day.solar.day)} ${day.solar.monthMeta.namePa}`
                : `${day.solar.day} ${day.solar.monthMeta.nameEn}`;

            return (
              <button
                key={day.isoDate}
                type="button"
                onClick={() => onSelectDay(day)}
                aria-pressed={isSelected}
                data-iso={day.isoDate}
                className={`group relative flex flex-col justify-between text-left p-1.5 sm:p-2.5 h-[78px] sm:h-[124px] lg:h-[132px] overflow-hidden transition-colors cursor-pointer focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary)] ${
                  !day.inCurrentGridMonth
                    ? 'bg-[var(--bg-outside-cell)] text-[var(--text-outside)]'
                    : isToday
                      ? 'bg-[var(--bg-today-cell)]'
                      : day.solar.isSangrand
                        ? 'bg-[var(--bg-surface-soft)]'
                        : 'bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-hover)]'
                } ${isSelected ? 'ring-2 ring-inset ring-[var(--accent-primary)]' : ''} ${
                  dimmedByFilter ? 'opacity-45' : ''
                }`}
              >
                <span className="sr-only">{cellAccessibleLabel}</span>

                {/* Top Row: Primary Day Numeral + Secondary Date */}
                <div aria-hidden="true" className="flex items-start justify-between gap-1 w-full">
                  <div className="flex items-baseline gap-1">
                    <span
                      className={`font-mono-tabular text-base sm:text-lg font-semibold leading-none ${
                        isToday
                          ? 'text-[var(--accent-primary-text)] underline decoration-2 underline-offset-4'
                          : day.solar.isSangrand && day.inCurrentGridMonth
                            ? 'text-[var(--accent-primary-text)]'
                            : day.inCurrentGridMonth
                              ? 'text-[var(--text-heading)]'
                              : 'text-[var(--text-outside)]'
                      }`}
                    >
                      {primaryNumeral}
                    </span>
                    {isBi && isSolarMode && day.inCurrentGridMonth && (
                      <span className="hidden sm:inline font-gurmukhi text-[11px] text-[var(--text-faint)]">
                        {toGurmukhiNumerals(day.solar.day)}
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-mono-tabular text-[10px] sm:text-xs font-medium leading-tight text-right truncate ${
                      !isSolarMode && day.solar.isSangrand && day.inCurrentGridMonth
                        ? 'text-[var(--accent-primary-text)] font-semibold'
                        : day.inCurrentGridMonth
                          ? 'text-[var(--text-muted)]'
                          : 'text-[var(--text-outside)]'
                    }`}
                  >
                    {isSolarMode ? (
                      <>
                        <span className="sm:hidden">{formatNum(day.gregorianDay, lang)}</span>
                        <span className="hidden sm:inline">{secondaryDateShort}</span>
                      </>
                    ) : (
                      <>
                        <span className="sm:hidden">{formatNum(day.solar.day, lang)}</span>
                        <span className="hidden sm:inline">{secondaryDateShort}</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Middle Row: Lunar Tithi + Moon Icon */}
                <div aria-hidden="true" className="mt-1 flex items-center justify-between gap-1 w-full min-h-[16px]">
                  <span
                    className={`font-gurmukhi text-[10px] sm:text-[11px] leading-tight truncate ${
                      day.lunar.isPuranmashi
                        ? 'font-semibold text-[var(--accent-gold-text)]'
                        : day.lunar.isMasya
                          ? 'font-semibold text-[var(--text-heading)]'
                          : day.lunar.isPanchmi || day.lunar.isAshtami || day.lunar.isEkadashi
                            ? 'font-medium text-[var(--accent-primary-text)]'
                            : 'text-[var(--text-faint)]'
                    }`}
                  >
                    <span className="sm:hidden" aria-hidden="true">
                      {isPa
                        ? `${day.lunar.pakshPa[0]}${toGurmukhiNumerals(day.lunar.pakshDay)}`
                        : `${day.lunar.paksh[0]}${day.lunar.pakshDay}`}
                    </span>
                    <span className="hidden sm:inline" aria-hidden="true">
                      {isPa ? day.lunar.shortTithiPa : day.lunar.shortTithiEn}
                    </span>
                  </span>

                  {showMoonIcon && (
                    <MoonPhaseIcon
                      elongationDeg={day.lunar.elongationDeg}
                      size={14}
                      decorative
                      className="shrink-0"
                    />
                  )}
                </div>

                {/* Bottom Row: Sangrand / Lunar / Historical Event / Personal Desi Date Markers */}
                <div aria-hidden="true" className="mt-1 space-y-1 w-full min-h-[10px] sm:min-h-[22px]">
                  {day.solar.isSangrand && (
                    <div
                      title={
                        isPa
                          ? `ਸੰਗਰਾਂਦ (ਮਹੀਨੇ ਦਾ ਆਰੰਭ) · ${day.solar.monthMeta.namePa}`
                          : `Sangrand (Month Start) · ${day.solar.monthMeta.nameEn}`
                      }
                      className="hidden sm:block rounded-xs bg-[var(--accent-primary-tint)] px-1.5 py-0.5 text-[10px] font-semibold tracking-tight text-[var(--accent-primary-text)] truncate"
                    >
                      {isPa
                        ? `ਸੰਗਰਾਂਦ · ${day.solar.monthMeta.namePa}`
                        : `Sangrand · ${day.solar.monthMeta.nameEn}`}
                    </div>
                  )}

                  {!hasPrimaryEvent && day.lunar.isPuranmashi && (
                    <div
                      title={
                        isPa
                          ? `${day.lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ (ਪੂਰਾ ਚੰਨ)`
                          : `${day.lunar.lunarMonthEn} Puranmashi (Full Moon)`
                      }
                      className="hidden sm:block rounded-xs bg-[var(--accent-gold-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-gold-text)] truncate"
                    >
                      {isPa
                        ? `${day.lunar.lunarMonthPa} ਪੂਰਨਮਾਸ਼ੀ`
                        : `${day.lunar.lunarMonthEn} Puranmashi`}
                    </div>
                  )}

                  {!hasPrimaryEvent && day.lunar.isMasya && (
                    <div
                      title={
                        isPa
                          ? `${day.lunar.lunarMonthPa} ਮੱਸਿਆ (ਅਮਾਵਸਿਆ)`
                          : `${day.lunar.lunarMonthEn} Masya (New Moon)`
                      }
                      className="hidden sm:block rounded-xs bg-[var(--accent-navy-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-heading)] truncate"
                    >
                      {isPa
                        ? `${day.lunar.lunarMonthPa} ਮੱਸਿਆ`
                        : `${day.lunar.lunarMonthEn} Masya`}
                    </div>
                  )}

                  {/* Desktop explicit event labels */}
                  {hasPrimaryEvent && (
                    <div className="hidden sm:flex flex-col gap-0.5">
                      {day.events.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          title={`${isPa ? ev.titlePa : isBi ? `${ev.titleEn} · ${ev.titlePa}` : ev.titleEn}${
                            ev.verificationStatus === 'conflict'
                              ? ' — Date conflict — needs verification'
                              : ev.verificationStatus === 'traditional-unverified'
                                ? ' — Traditional — not verified'
                                : ''
                          }`}
                          className={`rounded-xs px-1.5 py-0.5 text-[10px] sm:text-[11px] font-medium leading-tight truncate ${categoryTextClass(ev.category)}`}
                        >
                          {ev.verificationStatus === 'conflict' ? '⚠ ' : ''}
                          {isPa ? ev.shortLabelPa : ev.shortLabelEn}
                          {ev.verificationStatus === 'traditional-unverified' ? ' *' : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Desktop subtle Personal Desi Date badge */}
                  {hasPersonal && (
                    <div
                      data-testid={`personal-badge-${day.isoDate}`}
                      title={dayPersonal
                        .map((p) => `${p.title} (${getPersonalDateKindLabel(p.kind, isPa)})`)
                        .join(' · ')}
                      className="hidden sm:block rounded-xs bg-[var(--accent-personal-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-personal)] truncate"
                    >
                      {dayPersonal[0].title}
                      {dayPersonal.length > 1 ? ` +${dayPersonal.length - 1}` : ''}
                    </div>
                  )}

                  {/* Mobile compact bar indicators */}
                  {(hasPrimaryEvent ||
                    hasPersonal ||
                    day.solar.isSangrand ||
                    day.lunar.isPuranmashi ||
                    day.lunar.isMasya) && (
                    <div className="flex sm:hidden items-center gap-1 pt-0.5">
                      {day.solar.isSangrand && (
                        <span className="h-1.5 w-3 rounded-xs bg-[var(--accent-primary)]" aria-hidden="true" />
                      )}
                      {day.lunar.isPuranmashi && !hasPrimaryEvent && (
                        <span className="h-1.5 w-3 rounded-xs bg-[var(--accent-gold)]" aria-hidden="true" />
                      )}
                      {day.lunar.isMasya && !hasPrimaryEvent && (
                        <span className="h-1.5 w-3 rounded-xs bg-[var(--text-heading)]" aria-hidden="true" />
                      )}
                      {day.events.map((ev) => (
                        <span
                          key={ev.id}
                          className={`h-1.5 flex-1 max-w-[16px] rounded-xs ${
                            ev.category === 'gurpurab'
                              ? 'bg-[var(--accent-primary)]'
                              : ev.category === 'shaheedi'
                                ? 'bg-[var(--accent-shaheedi)]'
                                : ev.category === 'barsi'
                                  ? 'bg-[var(--accent-gold)]'
                                  : 'bg-[var(--text-heading)]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                      {hasPersonal && (
                        <span
                          data-testid={`personal-dot-${day.isoDate}`}
                          className="h-1.5 w-3 rounded-xs bg-[var(--accent-personal)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Month Highlights Strip (Below-the-fold lazy chunk deferred past first paint with reserved min-height for 0 CLS) */}
      {highlightsReady ? (
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="border-t border-[var(--border-subtle)] pt-5 min-h-[260px]"
            />
          }
        >
          <MonthHighlightsStrip
            isSolarMode={isSolarMode}
            isPa={isPa}
            isBi={isBi}
            lang={lang}
            year={year}
            monthIndex0={monthIndex0}
            currentSolarNameEn={currentSolarMeta.nameEn}
            currentSolarNamePa={currentSolarMeta.namePa}
            currentSolarSambat={currentSolarSpan.sambat}
            inMonthHighlights={inMonthHighlights}
            personalDates={personalDates}
            onSelectDay={onSelectDay}
          />
        </Suspense>
      ) : (
        <div
          aria-hidden="true"
          className="border-t border-[var(--border-subtle)] pt-5 min-h-[260px]"
        />
      )}
    </section>
  );
});
