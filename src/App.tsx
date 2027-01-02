/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {ArrowUpRight, Check, Loader2, Mail, MessageSquareText, Scale, X} from 'lucide-react';
import {Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {Header, type AppView} from './components/Header';
import {MonthlyJantriGrid, type CalendarFilter} from './components/MonthlyJantriGrid';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TabErrorBoundary} from './components/TabErrorBoundary';
import {TodayHero} from './components/TodayHero';
import {getBikramiMonthMeta, POTHI_BARAH_MAHA_URL} from './data/sambatData';
import type {
  CalendarGridMode,
  JantriDay,
  LanguageMode,
  PersonalDesiDate,
  ThemeId,
  UpcomingMilestone,
} from './data/types';
import {useTodayIso} from './hooks/useLiveClock';
import {
  addDaysIso,
  getBikramiSolarDate,
  getNextMilestones,
  getSolarMonthSpanByYearMonth,
  hasPerpetualAstronomyEngine,
  hasPrecomputedLunar,
  hasPrecomputedLunarOuter,
  isWithinSambat2083LunarWindow,
  MAX_PERPETUAL_SAMBAT,
  MIN_PERPETUAL_SAMBAT,
  registerPerpetualAstronomyEngine,
  registerPrecomputedLunarOuter,
  stepSolarYearMonth,
  SUPPORTED_MAX_MONTH,
  SUPPORTED_MIN_MONTH,
} from './utils/bikramiCore';
import {
  getCoreChunkIdForDate,
  getJantriDayLite,
  getMonthCalendarGridLite,
  getSolarMonthCalendarGridLite,
  hasLoadedCoreChunk,
  loadCoreEventsChunk,
  type CoreChunkId,
  type PerpetualEventsResolver,
} from './utils/jantriLite';
import {lazyWithRetry} from './utils/lazyWithRetry';
import {
  getPersonalDatesForSolarDay,
  loadPersonalDates,
  savePersonalDates,
} from './utils/personalDates';
import {scheduleIdle} from './utils/scheduleIdle';
import {
  clearSessionNavigation,
  createDefaultPersistedState,
  loadPersistedState,
  saveLastActiveGregorianDate,
  savePersistedState,
  saveSessionNavigation,
  type DirectoryFilterState,
  type DirectorySambatState,
} from './utils/statePersistence';

// Lazy-load off-screen views and modals with stale-chunk retry to keep desktop & mobile tabs resilient
const EventsDirectoryView = lazyWithRetry(() =>
  import('./components/EventsDirectoryView').then((m) => ({default: m.EventsDirectoryView})),
);
const SangrandsTableView = lazyWithRetry(() =>
  import('./components/SangrandsTableView').then((m) => ({default: m.SangrandsTableView})),
);
const PrintJantriView = lazyWithRetry(() =>
  import('./components/PrintJantriView').then((m) => ({default: m.PrintJantriView})),
);
const EventColophonDrawer = lazyWithRetry(() =>
  import('./components/EventColophonDrawer').then((m) => ({default: m.EventColophonDrawer})),
);
const PersonalDatesDrawer = lazyWithRetry(() =>
  import('./components/PersonalDatesDrawer').then((m) => ({default: m.PersonalDatesDrawer})),
);
const IcsExportModal = lazyWithRetry(() =>
  import('./components/IcsExportModal').then((m) => ({default: m.IcsExportModal})),
);
const LicenseCreditsModal = lazyWithRetry(() =>
  import('./components/LicenseCreditsModal').then((m) => ({default: m.LicenseCreditsModal})),
);
const FeedbackModal = lazyWithRetry(() =>
  import('./components/FeedbackModal').then((m) => ({default: m.FeedbackModal})),
);
const PurabReminderSection = lazyWithRetry(() =>
  import('./components/PurabReminderSection').then((m) => ({default: m.PurabReminderSection})),
);

const THEME_META_COLOR: Record<ThemeId, string> = {
  parchment: '#FAF6EE',
  surmai: '#071524',
  kesri: '#FFFBF2',
};

function getInitialNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

const TabLoadingFallback = ({
  isPa,
  onReturnToJantri,
}: {
  isPa: boolean;
  onReturnToJantri: () => void;
}) => (
  <div
    role="status"
    aria-live="polite"
    data-testid="tab-loading-fallback"
    className="min-h-[420px] flex flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-6 text-center"
  >
    <Loader2
      className="w-6 h-6 animate-spin text-[var(--accent-primary-text)]"
      aria-hidden="true"
    />
    <p className="text-sm font-medium text-[var(--text-heading)]">
      {isPa ? 'ਪੁਰਾਤਨ ਜੰਤਰੀ ਭਾਗ ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…' : 'Loading Puratan Jantri view…'}
    </p>
    <button
      type="button"
      onClick={onReturnToJantri}
      className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-heading)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
    >
      {isPa ? 'ਮੁੱਖ ਜੰਤਰੀ ਕੈਲੰਡਰ ਵੇਖੋ' : 'Open Jantri Calendar'}
    </button>
  </div>
);

export default function App() {
  const todayIso = useTodayIso();
  const [todayYear, todayMonth1] = useMemo(() => todayIso.split('-').map(Number), [todayIso]);
  const todaySolar = useMemo(() => getBikramiSolarDate(todayIso), [todayIso]);

  const initialPersisted = useMemo(() => {
    const defaults = createDefaultPersistedState(
      todayIso,
      todaySolar.sambat,
      todaySolar.monthId,
      todayYear,
      todayMonth1 - 1,
    );
    return loadPersistedState(defaults);
    // Intentionally read persisted state once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [lang, setLang] = useState<LanguageMode>(initialPersisted.lang);
  const [theme, setTheme] = useState<ThemeId>(initialPersisted.theme);
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(
    initialPersisted.remindersEnabled,
  );
  const [activeView, setActiveView] = useState<AppView>(initialPersisted.activeView);
  const [gridMode, setGridMode] = useState<CalendarGridMode>(initialPersisted.gridMode);
  const [activeSambat, setActiveSambat] = useState<number>(initialPersisted.activeSambat);
  const [activeMonthId, setActiveMonthId] = useState<number>(initialPersisted.activeMonthId);
  const [viewYear, setViewYear] = useState<number>(initialPersisted.viewYear);
  const [viewMonth0, setViewMonth0] = useState<number>(initialPersisted.viewMonth0);
  const [selectedIso, setSelectedIso] = useState<string>(initialPersisted.selectedIso);
  const [drawerDateIso, setDrawerDateIso] = useState<string | null>(
    initialPersisted.drawerDateIso,
  );
  const [activeFilter, setActiveFilter] = useState<CalendarFilter>(initialPersisted.activeFilter);
  const [sangrandYear, setSangrandYear] = useState<number>(initialPersisted.sangrandYear);
  const [directoryQuery, setDirectoryQuery] = useState<string>(initialPersisted.directoryQuery);
  const [directoryCategory, setDirectoryCategory] = useState<DirectoryFilterState>(
    initialPersisted.directoryCategory,
  );
  const [directorySambat, setDirectorySambat] = useState<DirectorySambatState>(
    initialPersisted.directorySambat,
  );
  const [directoryUpcomingOnly, setDirectoryUpcomingOnly] = useState<boolean>(
    initialPersisted.directoryUpcomingOnly,
  );
  const [lookupInput, setLookupInput] = useState<string>(initialPersisted.lookupInput);
  const [isIcsOpen, setIsIcsOpen] = useState<boolean>(false);
  const [isLicenseOpen, setIsLicenseOpen] = useState<boolean>(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState<boolean>(false);

  // Personal Desi/Bikrami Family Dates (localStorage)
  const [personalDates, setPersonalDates] = useState<PersonalDesiDate[]>(() => loadPersonalDates());
  const [isPersonalDatesOpen, setIsPersonalDatesOpen] = useState<boolean>(false);
  const [personalDateDraft, setPersonalDateDraft] = useState<{
    monthId: number;
    day: number;
  } | null>(null);

  // Share toast & 1-day-before reminder status
  const [shareToast, setShareToast] = useState<string | null>(null);
  const shareToastTimerRef = useRef<number | null>(null);
  const prevTodayRef = useRef<string>(todayIso);
  const hasMountedRef = useRef<boolean>(false);
  const hasPersistedStateRef = useRef<boolean>(false);
  const hasPersistedPersonalDatesRef = useRef<boolean>(false);
  const [perpetualResolver, setPerpetualResolver] = useState<PerpetualEventsResolver | null>(null);
  const [coreEventsRevision, setCoreEventsRevision] = useState<number>(0);
  const [milestones, setMilestones] = useState<{
    sangrand: UpcomingMilestone | null;
    puranmashi: UpcomingMilestone | null;
    masya: UpcomingMilestone | null;
  }>({sangrand: null, puranmashi: null, masya: null});
  const milestonesReadyRef = useRef<boolean>(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(getInitialNotificationPermission);
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);

  // Midnight rollover / daily auto-reset when the active Gregorian day changes
  useEffect(() => {
    if (prevTodayRef.current !== todayIso) {
      prevTodayRef.current = todayIso;
      setActiveSambat(todaySolar.sambat);
      setActiveMonthId(todaySolar.monthId);
      setViewYear(todayYear);
      setViewMonth0(todayMonth1 - 1);
      setSelectedIso(todayIso);
      setDrawerDateIso(null);
      setLookupInput(todayIso);
      setDirectorySambat(String(todaySolar.sambat));
      setSangrandYear(todaySolar.sambat);
      clearSessionNavigation();
      saveLastActiveGregorianDate(todayIso);
    }
  }, [todayIso, todaySolar.sambat, todaySolar.monthId, todayYear, todayMonth1]);

  useEffect(() => {
    document.documentElement.lang = lang === 'pa' ? 'pa' : 'en';
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'surmai');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLOR[theme]);
    }
  }, [theme]);

  useEffect(() => {
    if (!hasPersistedStateRef.current) {
      hasPersistedStateRef.current = true;
      return;
    }
    return scheduleIdle(() => {
      savePersistedState({
        activeView,
        lang,
        theme,
        remindersEnabled,
        gridMode,
        activeSambat,
        activeMonthId,
        viewYear,
        viewMonth0,
        selectedIso,
        drawerDateIso,
        activeFilter,
        sangrandYear,
        directoryQuery,
        directoryCategory,
        directorySambat,
        directoryUpcomingOnly,
        lookupInput,
      });
    }, 1000);
  }, [
    activeView,
    lang,
    theme,
    remindersEnabled,
    gridMode,
    activeSambat,
    activeMonthId,
    viewYear,
    viewMonth0,
    selectedIso,
    drawerDateIso,
    activeFilter,
    sangrandYear,
    directoryQuery,
    directoryCategory,
    directorySambat,
    directoryUpcomingOnly,
    lookupInput,
  ]);

  useEffect(() => {
    if (!hasPersistedPersonalDatesRef.current) {
      hasPersistedPersonalDatesRef.current = true;
      return;
    }
    return scheduleIdle(() => {
      savePersonalDates(personalDates);
    }, 1000);
  }, [personalDates]);

  useEffect(() => {
    return () => {
      if (shareToastTimerRef.current !== null) {
        window.clearTimeout(shareToastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    window.scrollTo({top: 0, behavior: 'auto'});
  }, [activeView]);

  // Lazily load perpetual Purab projection engine ONLY when viewing a year outside core 2082–2084
  const needsPerpetualEvents =
    activeSambat < 2082 ||
    activeSambat > 2084 ||
    todaySolar.sambat < 2082 ||
    todaySolar.sambat > 2084 ||
    (gridMode === 'gregorian' && (viewYear < 2025 || viewYear > 2028));

  useEffect(() => {
    if (!needsPerpetualEvents || perpetualResolver) return;
    let cancelled = false;
    import('./utils/bikramiEngine')
      .then((mod) => {
        if (!cancelled) {
          setPerpetualResolver(() => mod.getEventsForDate);
        }
      })
      .catch(() => {
        // Core lite solar/lunar grid remains functional even if perpetual dataset fails offline
      });
    return () => {
      cancelled = true;
    };
  }, [needsPerpetualEvents, perpetualResolver]);

  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const todayRecord = useMemo(
    () => getJantriDayLite(todayIso, true, perpetualResolver),
    // coreEventsRevision triggers refresh once lazy 2082/2084 tuple or astronomy chunks finish loading
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayIso, perpetualResolver, coreEventsRevision],
  );
  const todayPersonalDates = useMemo(
    () =>
      getPersonalDatesForSolarDay(
        personalDates,
        todayRecord.solar.monthId,
        todayRecord.solar.day,
      ),
    [personalDates, todayRecord.solar.monthId, todayRecord.solar.day],
  );

  // Defer 35-day upcoming milestone scan until after first paint to keep hydration TBT minimal
  useEffect(() => {
    return scheduleIdle(() => {
      milestonesReadyRef.current = true;
      setMilestones(getNextMilestones(todayIso));
    }, 800);
  }, [todayIso, coreEventsRevision]);

  const handleEnsureMilestones = () => {
    if (!milestonesReadyRef.current) {
      milestonesReadyRef.current = true;
      setMilestones(getNextMilestones(todayIso));
    }
  };

  const monthGrid = useMemo(
    () =>
      gridMode === 'solar'
        ? getSolarMonthCalendarGridLite(activeSambat, activeMonthId, perpetualResolver)
        : getMonthCalendarGridLite(viewYear, viewMonth0, perpetualResolver),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      gridMode,
      activeSambat,
      activeMonthId,
      viewYear,
      viewMonth0,
      perpetualResolver,
      coreEventsRevision,
    ],
  );

  // Lazily load compact Sambat 2082 / early-2083 / late-2083 / 2084 event tuples,
  // outer Sambat 2083 precomputed lunar data, and Meeus astronomy when the visible grid
  // or today's date touches dates outside the eager active Poh 2083 window.
  useEffect(() => {
    const needed = new Set<CoreChunkId>();
    let needsLunarOuter = false;
    let needsAstronomy = false;
    const considerLunar = (isoDate: string) => {
      if (hasPrecomputedLunar(isoDate) || hasPerpetualAstronomyEngine()) return;
      if (isWithinSambat2083LunarWindow(isoDate)) {
        if (!hasPrecomputedLunarOuter()) {
          needsLunarOuter = true;
        }
      } else {
        needsAstronomy = true;
      }
    };
    const consider = (isoDate: string, sambat: number) => {
      const chunkId = getCoreChunkIdForDate(isoDate, sambat);
      if (chunkId && !hasLoadedCoreChunk(chunkId)) {
        needed.add(chunkId);
      }
      considerLunar(isoDate);
    };
    consider(todayRecord.isoDate, todayRecord.solar.sambat);
    const tomorrowSolar = getBikramiSolarDate(tomorrowIso);
    consider(tomorrowIso, tomorrowSolar.sambat);
    for (const cell of monthGrid) {
      consider(cell.isoDate, cell.solar.sambat);
    }
    if (needed.size === 0 && !needsLunarOuter && !needsAstronomy) return;

    let cancelled = false;
    const runLoads = () => {
      const tasks: Promise<boolean>[] = [...needed].map((chunkId) => loadCoreEventsChunk(chunkId));
      if (needsLunarOuter && !needsAstronomy) {
        tasks.push(
          import('./data/precomputedLunar2083Outer')
            .then((mod) => {
              registerPrecomputedLunarOuter(mod.PRECOMPUTED_LUNAR_2083_OUTER);
              return true;
            })
            .catch(() => false),
        );
      }
      if (needsAstronomy) {
        tasks.push(
          import('./utils/astronomy')
            .then((mod) => {
              registerPerpetualAstronomyEngine({
                computeLunarInfoForDate: mod.computeLunarInfoForDate,
                computeSolarMonthSpansForSambat: mod.computeSolarMonthSpansForSambat,
              });
              return true;
            })
            .catch(() => false),
        );
      }
      Promise.all(tasks).then((results) => {
        if (!cancelled && results.some(Boolean)) {
          setCoreEventsRevision((r) => r + 1);
        }
      });
    };

    const immediate = needsLunarOuter || needsAstronomy;
    const cancelIdle = immediate ? (() => {}) : scheduleIdle(runLoads, 1200);
    if (immediate) runLoads();
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [todayRecord.isoDate, todayRecord.solar.sambat, tomorrowIso, monthGrid]);

  const activeMonthMeta = getBikramiMonthMeta(activeMonthId);

  const showShareToast = (message: string) => {
    setShareToast(message);
    if (shareToastTimerRef.current !== null) {
      window.clearTimeout(shareToastTimerRef.current);
    }
    shareToastTimerRef.current = window.setTimeout(() => {
      setShareToast(null);
      shareToastTimerRef.current = null;
    }, 3400);
  };

  const handleShareToday = async () => {
    const {shareDailyJantri} = await import('./utils/shareDailyJantri');
    const outcome = await shareDailyJantri(todayRecord, todayPersonalDates);
    if (outcome === 'copied') {
      showShareToast(lang === 'pa' ? 'WhatsApp ਲਈ ਕਾਪੀ ਹੋ ਗਿਆ!' : 'Copied for WhatsApp!');
    } else if (outcome === 'shared') {
      showShareToast(lang === 'pa' ? 'ਅੱਜ ਦੀ ਜੰਤਰੀ ਸਾਂਝੀ ਕੀਤੀ ਗਈ!' : 'Shared today’s Jantri!');
    } else if (outcome === 'failed') {
      showShareToast(
        lang === 'pa' ? 'ਕਾਪੀ ਨਹੀਂ ਹੋ ਸਕਿਆ — ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।' : 'Could not copy — please try again.',
      );
    }
  };

  const handleToggleReminders = async () => {
    setReminderFeedback(null);
    if (remindersEnabled) {
      setRemindersEnabled(false);
      return;
    }

    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      setRemindersEnabled(true);
      setReminderFeedback(
        lang === 'pa'
          ? 'ਯਾਦ-ਦਹਾਨੀ ਚਾਲੂ — ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸਿਸਟਮ ਸੂਚਨਾ ਉਪਲਬਧ ਨਹੀਂ, ਪਰ ਕੱਲ੍ਹ ਦਾ ਪੁਰਬ ਇੱਥੇ ਦਿਖਾਈ ਦੇਵੇਗਾ।'
          : 'Reminders saved — browser notifications are unavailable here, so tomorrow’s Purab preview will show right below.',
      );
      return;
    }

    const currentPerm = Notification.permission;
    setNotificationPermission(currentPerm);

    if (currentPerm === 'granted') {
      setRemindersEnabled(true);
      const {dispatchTomorrowPurabNotification, getTomorrowObservances} = await import(
        './utils/purabReminders'
      );
      dispatchTomorrowPurabNotification(
        getTomorrowObservances(todayIso, personalDates, perpetualResolver),
        lang === 'pa',
      );
      return;
    }

    if (currentPerm === 'denied') {
      setRemindersEnabled(false);
      setReminderFeedback(
        lang === 'pa'
          ? 'ਬ੍ਰਾਊਜ਼ਰ ਸੂਚਨਾਵਾਂ ਬੰਦ ਹਨ — ਕਿਰਪਾ ਕਰਕੇ ਬ੍ਰਾਊਜ਼ਰ ਸੈਟਿੰਗਾਂ ਵਿੱਚ Notifications ਦੀ ਇਜਾਜ਼ਤ ਦਿਓ।'
          : 'Notifications are blocked by your browser — allow Notifications in site settings to turn on alerts.',
      );
      return;
    }

    try {
      const requested = await Notification.requestPermission();
      setNotificationPermission(requested);
      if (requested === 'granted') {
        setRemindersEnabled(true);
        const {dispatchTomorrowPurabNotification, getTomorrowObservances} = await import(
          './utils/purabReminders'
        );
        dispatchTomorrowPurabNotification(
          getTomorrowObservances(todayIso, personalDates, perpetualResolver),
          lang === 'pa',
        );
      } else if (requested === 'denied') {
        setRemindersEnabled(false);
        setReminderFeedback(
          lang === 'pa'
            ? 'ਸੂਚਨਾ ਦੀ ਇਜਾਜ਼ਤ ਨਹੀਂ ਮਿਲੀ — ਤੁਸੀਂ ਬ੍ਰਾਊਜ਼ਰ ਸੈਟਿੰਗਾਂ ਤੋਂ ਬਾਅਦ ਵਿੱਚ ਚਾਲੂ ਕਰ ਸਕਦੇ ਹੋ।'
            : 'Notification permission was declined — you can re-enable it anytime in browser settings.',
        );
      } else {
        setRemindersEnabled(false);
      }
    } catch {
      setRemindersEnabled(true);
    }
  };

  const handleAddPersonalDate = (entry: Omit<PersonalDesiDate, 'id' | 'createdAt'>) => {
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `pd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nextItem: PersonalDesiDate = {
      ...entry,
      id,
      createdAt: new Date().toISOString(),
    };
    setPersonalDates((prev) => [nextItem, ...prev]);
  };

  const handleDeletePersonalDate = (id: string) => {
    setPersonalDates((prev) => prev.filter((item) => item.id !== id));
  };

  const handleOpenPersonalDatesForDay = (monthId: number, day: number) => {
    setPersonalDateDraft({monthId, day});
    setDrawerDateIso(null);
    setIsPersonalDatesOpen(true);
  };

  const handleSelectSolarMonth = (sambat: number, monthId: number) => {
    const clampedSambat = Math.max(MIN_PERPETUAL_SAMBAT, Math.min(MAX_PERPETUAL_SAMBAT, sambat));
    const clampedMonth = Math.max(1, Math.min(12, monthId));
    const span = getSolarMonthSpanByYearMonth(clampedSambat, clampedMonth);
    const [sy, sm] = span.startDate.split('-').map(Number);
    setActiveSambat(clampedSambat);
    setActiveMonthId(clampedMonth);
    setViewYear(sy);
    setViewMonth0(sm - 1);
    saveSessionNavigation({
      activeSambat: clampedSambat,
      activeMonthId: clampedMonth,
      viewYear: sy,
      viewMonth0: sm - 1,
    });
  };

  const handlePrevMonth = () => {
    if (gridMode === 'solar') {
      const prev = stepSolarYearMonth(activeSambat, activeMonthId, -1);
      handleSelectSolarMonth(prev.sambat, prev.monthId);
      return;
    }
    if (viewYear === SUPPORTED_MIN_MONTH.year && viewMonth0 <= SUPPORTED_MIN_MONTH.monthIndex0) {
      return;
    }
    const nextYear = viewMonth0 === 0 ? viewYear - 1 : viewYear;
    const nextMonth0 = viewMonth0 === 0 ? 11 : viewMonth0 - 1;
    setViewYear(nextYear);
    setViewMonth0(nextMonth0);
    saveSessionNavigation({
      activeSambat,
      activeMonthId,
      viewYear: nextYear,
      viewMonth0: nextMonth0,
    });
  };

  const handleNextMonth = () => {
    if (gridMode === 'solar') {
      const next = stepSolarYearMonth(activeSambat, activeMonthId, 1);
      handleSelectSolarMonth(next.sambat, next.monthId);
      return;
    }
    if (viewYear === SUPPORTED_MAX_MONTH.year && viewMonth0 >= SUPPORTED_MAX_MONTH.monthIndex0) {
      return;
    }
    const nextYear = viewMonth0 === 11 ? viewYear + 1 : viewYear;
    const nextMonth0 = viewMonth0 === 11 ? 0 : viewMonth0 + 1;
    setViewYear(nextYear);
    setViewMonth0(nextMonth0);
    saveSessionNavigation({
      activeSambat,
      activeMonthId,
      viewYear: nextYear,
      viewMonth0: nextMonth0,
    });
  };

  const handleGoToday = () => {
    setActiveSambat(todaySolar.sambat);
    setActiveMonthId(todaySolar.monthId);
    setViewYear(todayYear);
    setViewMonth0(todayMonth1 - 1);
    setSelectedIso(todayIso);
    clearSessionNavigation();
  };

  const handleJumpSambat = (sambat: number) => {
    handleSelectSolarMonth(sambat, 1);
  };

  const handleSelectDay = (day: JantriDay) => {
    setSelectedIso(day.isoDate);
    setDrawerDateIso(day.isoDate);
  };

  const handleJumpToDateAndOpen = (isoDate: string) => {
    const [y, m] = isoDate.split('-').map(Number);
    const solar = getBikramiSolarDate(isoDate);
    setActiveSambat(solar.sambat);
    setActiveMonthId(solar.monthId);
    setViewYear(y);
    setViewMonth0(m - 1);
    setSelectedIso(isoDate);
    setDrawerDateIso(isoDate);
    saveSessionNavigation({
      activeSambat: solar.sambat,
      activeMonthId: solar.monthId,
      viewYear: y,
      viewMonth0: m - 1,
    });
  };

  const handleJumpToGridDate = (isoDate: string) => {
    const [y, m] = isoDate.split('-').map(Number);
    const solar = getBikramiSolarDate(isoDate);
    setActiveSambat(solar.sambat);
    setActiveMonthId(solar.monthId);
    setViewYear(y);
    setViewMonth0(m - 1);
    setSelectedIso(isoDate);
    setActiveView('jantri');
    saveSessionNavigation({
      activeSambat: solar.sambat,
      activeMonthId: solar.monthId,
      viewYear: y,
      viewMonth0: m - 1,
    });
  };

  const isPa = lang === 'pa';

  return (
    <div
      className={`min-h-screen flex flex-col parchment-surface text-[var(--text-primary)] ${isPa ? 'lang-pa' : ''}`}
    >
      <a
        href="#main-content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[var(--accent-navy)] focus:text-[var(--accent-on-navy)] focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        {isPa ? 'ਮੁੱਖ ਕੈਲੰਡਰ ’ਤੇ ਜਾਓ' : 'Skip to calendar content'}
      </a>

      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        lang={lang}
        onSelectLang={setLang}
        theme={theme}
        onSelectTheme={setTheme}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 mx-auto w-full max-w-7xl px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-12 space-y-5 sm:space-y-6 focus:outline-none"
      >
        <TabErrorBoundary
          lang={lang}
          resetKey={activeView}
          onReturnToJantri={() => setActiveView('jantri')}
        >
          {activeView === 'jantri' && (
            <>
              <TodayHero
                today={todayRecord}
                todayPersonalDates={todayPersonalDates}
                milestones={milestones}
                lang={lang}
                onJumpToDate={handleJumpToDateAndOpen}
                onShareToday={handleShareToday}
                onExpandDetails={handleEnsureMilestones}
              />

              <MonthlyJantriGrid
                gridMode={gridMode}
                activeSambat={activeSambat}
                activeMonthId={activeMonthId}
                year={viewYear}
                monthIndex0={viewMonth0}
                days={monthGrid}
                todayIso={todayIso}
                selectedIso={selectedIso}
                activeFilter={activeFilter}
                personalDates={personalDates}
                lang={lang}
                onChangeGridMode={setGridMode}
                onSelectSolarMonth={handleSelectSolarMonth}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onGoToday={handleGoToday}
                onJumpSambat={handleJumpSambat}
                onSelectFilter={setActiveFilter}
                onSelectDay={handleSelectDay}
                onOpenIcsModal={() => setIsIcsOpen(true)}
                onOpenPersonalDates={() => {
                  setPersonalDateDraft({
                    monthId: todayRecord.solar.monthId,
                    day: todayRecord.solar.day,
                  });
                  setIsPersonalDatesOpen(true);
                }}
                onOpenPrintView={() => setActiveView('print')}
              />

              <Suspense
                fallback={
                  <div
                    aria-hidden="true"
                    className="no-print min-h-[76px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-3.5 sm:px-5"
                  />
                }
              >
                <PurabReminderSection
                  lang={lang}
                  todayIso={todayIso}
                  personalDates={personalDates}
                  perpetualResolver={perpetualResolver}
                  coreEventsRevision={coreEventsRevision}
                  enabled={remindersEnabled}
                  permissionStatus={notificationPermission}
                  statusFeedback={reminderFeedback}
                  onToggleReminders={handleToggleReminders}
                  onInspectTomorrow={handleJumpToDateAndOpen}
                />
              </Suspense>
            </>
          )}

          {activeView === 'events' && (
            <Suspense
              fallback={
                <TabLoadingFallback isPa={isPa} onReturnToJantri={() => setActiveView('jantri')} />
              }
            >
              <EventsDirectoryView
                todayIso={todayIso}
                lang={lang}
                query={directoryQuery}
                onQueryChange={setDirectoryQuery}
                category={directoryCategory}
                onCategoryChange={setDirectoryCategory}
                sambat={directorySambat}
                onSambatChange={setDirectorySambat}
                upcomingOnly={directoryUpcomingOnly}
                onUpcomingOnlyChange={setDirectoryUpcomingOnly}
                lookupInput={lookupInput}
                onLookupInputChange={setLookupInput}
                onSelectDate={handleJumpToDateAndOpen}
                onJumpToGridDate={handleJumpToGridDate}
              />
            </Suspense>
          )}

          {activeView === 'sangrands' && (
            <Suspense
              fallback={
                <TabLoadingFallback isPa={isPa} onReturnToJantri={() => setActiveView('jantri')} />
              }
            >
              <SangrandsTableView
                lang={lang}
                selectedSambat={sangrandYear}
                onSelectSambat={setSangrandYear}
                onSelectDate={handleJumpToDateAndOpen}
              />
            </Suspense>
          )}

          {activeView === 'print' && (
            <Suspense
              fallback={
                <TabLoadingFallback isPa={isPa} onReturnToJantri={() => setActiveView('jantri')} />
              }
            >
              <PrintJantriView
                gridMode={gridMode}
                activeSambat={activeSambat}
                activeMonthId={activeMonthId}
                year={viewYear}
                monthIndex0={viewMonth0}
                days={monthGrid}
                personalDates={personalDates}
                lang={lang}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onBackToInteractive={() => setActiveView('jantri')}
              />
            </Suspense>
          )}
        </TabErrorBoundary>
      </main>

      {/* Quiet Archival Institutional Footer */}
      <footer className="no-print border-t border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] py-6 pb-24 lg:pb-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-[var(--text-muted)]">
          <div className="space-y-0.5">
            <p className="font-semibold text-[var(--text-heading)] flex flex-wrap items-center gap-x-1">
              <a
                href="https://tatkhalsa.in"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="footer-tatkhalsa-link"
                className="inline-flex items-center gap-0.5 min-h-[36px] py-1 hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4"
              >
                <span>{isPa ? 'ਤੱਤਖ਼ਾਲਸਾ ਫ਼ਾਊਂਡੇਸ਼ਨ' : 'Tatkhalsa Foundation'}</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </a>
              <span aria-hidden="true">·</span>
              <span>{isPa ? 'ਤੱਤਖ਼ਾਲਸਾ ਪੁਰਾਤਨ ਜੰਤਰੀ' : 'Tat Khalsa Puratan Jantri'}</span>
            </p>
            <p>
              {isPa
                ? 'ਪ੍ਰਮਾਣਿਕ ਚੰਦਰ-ਸੂਰਜੀ ਬਿਕ੍ਰਮੀ ਸੰਮਤ (੨੦੮੨–੨੦੮੪ ਪ੍ਰਮਾਣਿਤ ਅਤੇ ਸਦੀਵੀ ਇੰਜਣ) · ਸ੍ਰੀ ਅਨੰਦਪੁਰ ਸਾਹਿਬ (IST) ਅਨੁਸਾਰ।'
                : 'Authentic Luni-Solar Puratan Bikrami Chronology (Sambat 2082–2084 Verified & Perpetual Engine) · Anchored to Sri Anandpur Sahib (IST).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 shrink-0">
            <PWAInstallButton lang={lang} variant="footer" />
            <button
              type="button"
              data-testid="open-feedback-btn"
              onClick={() => setIsFeedbackOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[36px] py-1 font-medium text-[var(--text-heading)] hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4 cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isPa ? 'ਸੁਝਾਅ / ਸੁਧਾਰ' : 'Feedback'}</span>
            </button>
            <a
              href="mailto:info@tatkhalsa.in"
              data-testid="footer-email-link"
              className="inline-flex items-center gap-1 min-h-[36px] py-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>info@tatkhalsa.in</span>
            </a>
            <button
              type="button"
              data-testid="license-credits-btn"
              onClick={() => setIsLicenseOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[36px] py-1 font-medium text-[var(--text-heading)] hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isPa
                  ? 'ਲਾਇਸੈਂਸ ਅਤੇ ਸਰੋਤ'
                  : 'License & Credits'}
              </span>
            </button>
            <a
              href="https://github.com/Tatkhalsa-Foundation/tatkhalsa-puratan-jantri"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[36px] py-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4"
            >
              <span>GitHub</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href={POTHI_BARAH_MAHA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[36px] py-1 font-medium text-[var(--text-heading)] hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4"
            >
              <span>{isPa ? 'ਪੋਥੀ ਸਾਹਿਬ' : 'pothi.tatkhalsa.in'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setIsIcsOpen(true)}
              className="inline-flex items-center min-h-[36px] py-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4 cursor-pointer"
            >
              {isPa ? '.ics / ਸਿੰਕ' : 'Export .ics'}
            </button>
            <a
              href="https://komjot.com"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="footer-komjot-link"
              className="inline-flex items-center gap-1 min-h-[36px] py-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary-text)] hover:underline underline-offset-4"
            >
              <span>Made by KomJot</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      {/* 1-Tap Share Confirmation Toast */}
      {shareToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="share-toast"
          className="no-print fixed bottom-20 lg:bottom-5 right-4 z-50 flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-navy)] text-[var(--accent-on-navy)] px-3.5 py-2.5 text-xs font-medium shadow-xl"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{shareToast}</span>
          <button
            type="button"
            onClick={() => setShareToast(null)}
            aria-label={isPa ? 'ਸੂਚਨਾ ਬੰਦ ਕਰੋ' : 'Dismiss share notification'}
            className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-sm opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Lazily Mounted Modals & Drawers — Zero startup overhead when closed */}
      {drawerDateIso && (
        <Suspense fallback={null}>
          <EventColophonDrawer
            dateIso={drawerDateIso}
            personalDates={personalDates}
            lang={lang}
            onAddPersonalDateForDay={handleOpenPersonalDatesForDay}
            onClose={() => setDrawerDateIso(null)}
          />
        </Suspense>
      )}

      {isPersonalDatesOpen && (
        <Suspense fallback={null}>
          <PersonalDatesDrawer
            isOpen={isPersonalDatesOpen}
            lang={lang}
            todayIso={todayIso}
            initialMonthId={personalDateDraft?.monthId ?? todayRecord.solar.monthId}
            initialDay={personalDateDraft?.day ?? todayRecord.solar.day}
            personalDates={personalDates}
            onAddPersonalDate={handleAddPersonalDate}
            onDeletePersonalDate={handleDeletePersonalDate}
            onJumpToDate={handleJumpToGridDate}
            onOpenIcsModal={() => setIsIcsOpen(true)}
            onClose={() => setIsPersonalDatesOpen(false)}
          />
        </Suspense>
      )}

      {isIcsOpen && (
        <Suspense fallback={null}>
          <IcsExportModal
            isOpen={isIcsOpen}
            lang={lang}
            personalDates={personalDates}
            onClose={() => setIsIcsOpen(false)}
          />
        </Suspense>
      )}

      {isLicenseOpen && (
        <Suspense fallback={null}>
          <LicenseCreditsModal
            isOpen={isLicenseOpen}
            lang={lang}
            onClose={() => setIsLicenseOpen(false)}
          />
        </Suspense>
      )}

      {isFeedbackOpen && (
        <Suspense fallback={null}>
          <FeedbackModal
            isOpen={isFeedbackOpen}
            lang={lang}
            activeDateIso={selectedIso}
            activeSambat={activeSambat}
            activeMonthNameEn={activeMonthMeta.nameEn}
            activeMonthNamePa={activeMonthMeta.namePa}
            onClose={() => setIsFeedbackOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
