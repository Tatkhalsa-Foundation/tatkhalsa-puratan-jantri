import React, {useEffect, useMemo} from 'react';
import type {LanguageMode, PersonalDesiDate} from '../data/types';
import type {PerpetualEventsResolver} from '../utils/jantriLite';
import {dispatchTomorrowPurabNotification, getTomorrowObservances} from '../utils/purabReminders';
import {PurabReminderStrip} from './PurabReminderStrip';

interface PurabReminderSectionProps {
  lang: LanguageMode;
  todayIso: string;
  personalDates: PersonalDesiDate[];
  perpetualResolver: PerpetualEventsResolver | null;
  coreEventsRevision: number;
  enabled: boolean;
  permissionStatus: NotificationPermission | 'unsupported';
  statusFeedback: string | null;
  onToggleReminders: () => void;
  onInspectTomorrow: (isoDate: string) => void;
}

export const PurabReminderSection: React.FC<PurabReminderSectionProps> = ({
  lang,
  todayIso,
  personalDates,
  perpetualResolver,
  coreEventsRevision,
  enabled,
  permissionStatus,
  statusFeedback,
  onToggleReminders,
  onInspectTomorrow,
}) => {
  const tomorrowSummary = useMemo(
    () => getTomorrowObservances(todayIso, personalDates, perpetualResolver),
    // coreEventsRevision triggers refresh once lazy 2082/2084 tuple chunks finish loading
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayIso, personalDates, perpetualResolver, coreEventsRevision],
  );

  useEffect(() => {
    if (!enabled || !tomorrowSummary.hasReminderItems) return;
    dispatchTomorrowPurabNotification(tomorrowSummary, lang === 'pa');
  }, [enabled, tomorrowSummary, lang]);

  return (
    <PurabReminderStrip
      lang={lang}
      enabled={enabled}
      permissionStatus={permissionStatus}
      statusFeedback={statusFeedback}
      tomorrowSummary={tomorrowSummary}
      onToggleReminders={onToggleReminders}
      onInspectTomorrow={onInspectTomorrow}
    />
  );
};
