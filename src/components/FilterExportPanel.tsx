import {CalendarPlus, Printer} from 'lucide-react';
import React from 'react';
import {getBikramiMonthMeta} from '../data/sambatData';
import type {CalendarGridMode, LanguageMode, SolarMonthSpan} from '../data/types';
import {toGurmukhiNumerals} from '../utils/bikramiCore';
import type {CalendarFilter} from './MonthlyJantriGrid';
import {PWAInstallButton} from './PWAInstallButton';

const PERPETUAL_QUICK_SAMBATS = Array.from({length: 16}, (_, i) => 2080 + i);

interface FilterExportPanelProps {
  isSolarMode: boolean;
  isPa: boolean;
  isBi: boolean;
  lang: LanguageMode;
  activeSambat: number;
  activeSambatView: number;
  activeMonthId: number;
  activeSambatSpans: readonly SolarMonthSpan[];
  activeFilter: CalendarFilter;
  filterOptions: readonly {id: CalendarFilter; en: string; pa: string}[];
  onChangeGridMode: (mode: CalendarGridMode) => void;
  onJumpSambat: (sambat: number) => void;
  onSelectSolarMonth: (sambat: number, monthId: number) => void;
  onSelectFilter: (filter: CalendarFilter) => void;
  onOpenIcsModal: () => void;
  onOpenPrintView: () => void;
}

export const FilterExportPanel: React.FC<FilterExportPanelProps> = ({
  isSolarMode,
  isPa,
  isBi,
  lang,
  activeSambat,
  activeSambatView,
  activeMonthId,
  activeSambatSpans,
  activeFilter,
  filterOptions,
  onChangeGridMode,
  onJumpSambat,
  onSelectSolarMonth,
  onSelectFilter,
  onOpenIcsModal,
  onOpenPrintView,
}) => (
  <div
    data-testid="filter-export-panel"
    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3"
  >
    {/* Row 1: Calendar Mode, Sambat Switcher & Month Jump */}
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={isPa ? 'ਕੈਲੰਡਰ ਢਾਂਚਾ' : 'Calendar organization mode'}
        className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
      >
        <button
          type="button"
          onClick={() => onChangeGridMode('solar')}
          aria-pressed={isSolarMode}
          className={`min-h-[34px] px-2.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isSolarMode
              ? 'bg-[var(--accent-navy)] text-[var(--accent-on-navy)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          {isPa ? 'ਦੇਸੀ ਮਹੀਨੇ' : 'Desi Months'}
        </button>
        <button
          type="button"
          onClick={() => onChangeGridMode('gregorian')}
          aria-pressed={!isSolarMode}
          className={`min-h-[34px] px-2.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            !isSolarMode
              ? 'bg-[var(--accent-navy)] text-[var(--accent-on-navy)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          {isPa ? 'ਅੰਗਰੇਜ਼ੀ' : 'Gregorian'}
        </button>
      </div>

      <div
        role="group"
        aria-label={isPa ? 'ਸੰਮਤ ਚੁਣੋ' : 'Select Sambat year'}
        className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
      >
        {(
          [
            {year: 2082 as const, en: 'Sambat 2082', pa: 'ਸੰਮਤ ੨੦੮੨'},
            {year: 2083 as const, en: 'Sambat 2083', pa: 'ਸੰਮਤ ੨੦੮੩'},
            {year: 2084 as const, en: 'Sambat 2084', pa: 'ਸੰਮਤ ੨੦੮੪'},
          ] as const
        ).map((opt) => (
          <button
            key={opt.year}
            type="button"
            onClick={() => onJumpSambat(opt.year)}
            aria-pressed={activeSambatView === opt.year}
            className={`min-h-[34px] px-2.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSambatView === opt.year
                ? 'bg-[var(--bg-surface)] text-[var(--text-heading)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {isPa ? opt.pa : opt.en}
          </button>
        ))}
      </div>

      <div className="shrink-0">
        <label htmlFor="perpetual-sambat-select" className="sr-only">
          {isPa ? 'ਕੋਈ ਵੀ ਸੰਮਤ ਚੁਣੋ' : 'Jump to any Sambat year'}
        </label>
        <select
          id="perpetual-sambat-select"
          aria-label={isPa ? 'ਕੋਈ ਵੀ ਸੰਮਤ ਚੁਣੋ' : 'Jump to any Sambat year'}
          value={PERPETUAL_QUICK_SAMBATS.includes(activeSambatView) ? activeSambatView : activeSambatView}
          onChange={(e) => onJumpSambat(Number(e.target.value))}
          className="min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--accent-primary)] cursor-pointer"
        >
          {!PERPETUAL_QUICK_SAMBATS.includes(activeSambatView) && (
            <option value={activeSambatView}>
              {isPa
                ? `ਸੰਮਤ ${toGurmukhiNumerals(activeSambatView)} (${toGurmukhiNumerals(activeSambatView - 57)}–${toGurmukhiNumerals((activeSambatView - 56) % 100)})`
                : `Sambat ${activeSambatView} (${activeSambatView - 57}–${String((activeSambatView - 56) % 100).padStart(2, '0')})`}
            </option>
          )}
          {PERPETUAL_QUICK_SAMBATS.map((s) => (
            <option key={s} value={s}>
              {isPa
                ? `ਸੰਮਤ ${toGurmukhiNumerals(s)} (${toGurmukhiNumerals(s - 57)}–${toGurmukhiNumerals((s - 56) % 100)})`
                : `Sambat ${s} (${s - 57}–${String((s - 56) % 100).padStart(2, '0')})`}
            </option>
          ))}
        </select>
      </div>

      {isSolarMode && (
        <div className="shrink-0">
          <label htmlFor="solar-month-select" className="sr-only">
            {isPa ? 'ਦੇਸੀ ਮਹੀਨਾ ਚੁਣੋ' : 'Select Punjabi solar month'}
          </label>
          <select
            id="solar-month-select"
            aria-label={isPa ? 'ਦੇਸੀ ਮਹੀਨਾ ਚੁਣੋ' : 'Select Punjabi solar month'}
            value={activeMonthId}
            onChange={(e) => onSelectSolarMonth(activeSambat, Number(e.target.value))}
            className="min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--accent-primary)] cursor-pointer"
          >
            {activeSambatSpans.map((span) => {
              const m = getBikramiMonthMeta(span.monthId);
              return (
                <option key={`${span.sambat}-${span.monthId}`} value={span.monthId}>
                  {isPa
                    ? `${m.namePa} ${toGurmukhiNumerals(span.sambat)}`
                    : isBi
                      ? `${m.nameEn} (${m.namePa}) ${span.sambat}`
                      : `${m.nameEn} ${span.sambat}`}
                </option>
              );
            })}
          </select>
        </div>
      )}
    </div>

    {/* Row 2: Category Filter Pills + Export .ics / Print A4 */}
    <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between pt-2 border-t border-[var(--border-subtle)]">
      <div
        role="group"
        aria-label={isPa ? 'ਦਿਹਾੜੇ ਫਿਲਟਰ ਕਰੋ' : 'Filter marked dates'}
        className="flex items-center gap-1 overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 max-w-full"
      >
        {filterOptions.map((opt) => {
          const active = activeFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectFilter(opt.id)}
              aria-pressed={active}
              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[var(--accent-navy)] text-[var(--accent-on-navy)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isPa ? opt.pa : opt.en}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenIcsModal}
          data-testid="export-ics-btn"
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarPlus
            className="w-3.5 h-3.5 text-[var(--accent-primary-text)]"
            aria-hidden="true"
          />
          <span>{isPa ? '.ics ਕੈਲੰਡਰ ਡਾਊਨਲੋਡ' : 'Export .ics'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenPrintView}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 text-[var(--accent-primary-text)]" aria-hidden="true" />
          <span>{isPa ? 'ਪ੍ਰਿੰਟ A4' : 'Print A4'}</span>
        </button>
        <PWAInstallButton lang={lang} />
      </div>
    </div>
  </div>
);
