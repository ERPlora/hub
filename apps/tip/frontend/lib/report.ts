// What the report of the team's tips says of each line: whose it is and its working day.
import { formatDateTime } from '@erplora/ui/components';

import type { ReportBy, ReportRowOut } from '../operations';

/** The report's views: its own by person and by shift, and what is pending to pay the team, which has no period. */
export type ReportView = ReportBy | 'due';
export const REPORT_VIEWS: readonly ReportView[] = ['person', 'shift', 'due'];

type Translate = (key: string) => string;

export interface ReportSay {
  t: Translate;
  locale: string;
  /** The business's time zone; the device's while unknown. */
  zone?: string;
}

/** Whose the line is; nobody's is unassigned by person, and outside every clocked working day by shift. */
export function lineName(row: ReportRowOut, by: ReportBy, t: Translate): string {
  if (row.member_name) return row.member_name;
  return by === 'person' ? t('tip.list.unassigned') : t('tip.report.outside');
}

/** The working day of a line by shift, on the business's clock: from its clock-in to its clock-out, or still open. */
export function shiftText(row: ReportRowOut, say: ReportSay): string {
  if (!row.clock_in_at) return '—';
  const start = formatDateTime(row.clock_in_at, say.locale, { timeZone: say.zone });
  const end = row.clock_out_at
    ? new Intl.DateTimeFormat(say.locale, { timeStyle: 'short', timeZone: say.zone }).format(new Date(row.clock_out_at))
    : say.t('tip.report.open');
  return `${start} – ${end}`;
}
