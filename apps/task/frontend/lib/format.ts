// How the task screens paint days, moments, tones and tags (pages never format by hand). Days and moments are
// written by the Hub's shared `formatDateTime`, so a task reads like every other screen. A due date is a PURE day
// (`YYYY-MM-DD`): the same day in every time zone. «Today» and a moment are on the business's clock: each takes its
// zone (`useBusinessZone`, hub#779), required so that no screen forgets it. It is `undefined` until the business
// answers and `Intl` then uses the device's, never a zone written here.
import { dayIn, formatDateTime, type StatusPillTone } from '@erplora/ui/components';

import type { TaskOut } from '../../../../frontend/generated/operation-types/task';

/** Today in the business's time zone, `YYYY-MM-DD`. */
export function businessToday(timeZone: string | undefined, now: Date = new Date()): string {
  return dayIn(now, timeZone);
}

export function isClosed(status: TaskOut['status']): boolean {
  return status === 'done' || status === 'cancelled';
}

/** `overdue` | `today` | `none`. A closed task is never late: there is nothing left to do with it. */
export function dueTone(
  due: string | null | undefined,
  status: TaskOut['status'],
  timeZone: string | undefined,
  now: Date = new Date(),
): 'overdue' | 'today' | 'none' {
  const day = /^(\d{4}-\d{2}-\d{2})/.exec(due ?? '')?.[1];
  if (!day || isClosed(status)) return 'none';
  const today = businessToday(timeZone, now);
  if (day < today) return 'overdue';
  return day === today ? 'today' : 'none';
}

/** A pure day as `Sep 1, 2026` (`1 sept 2026`), the same day in every time zone; `—` without one. */
export function formatDay(day: string | null | undefined, locale: string): string {
  const ymd = /^\d{4}-\d{2}-\d{2}/.exec(day ?? '')?.[0];
  return ymd ? formatDateTime(ymd, locale, { only: 'day', timeZone: 'UTC' }) : '—';
}

/** A moment as `Oct 15, 2026, 1:30 AM` (`15 oct 2026, 1:30`) in the business's time zone; `—` without one. */
export function formatMoment(value: string | null | undefined, locale: string, timeZone: string | undefined): string {
  return value ? formatDateTime(value, locale, { timeZone }) : '—';
}

/** The colour of each status chip (the old badges: in progress blue, blocked amber, done green, cancelled red). */
export const STATUS_TONE: Readonly<Record<TaskOut['status'], StatusPillTone>> = Object.freeze({
  todo: 'neutral',
  in_progress: 'info',
  blocked: 'warning',
  done: 'success',
  cancelled: 'danger',
});

/** The standard escalation of priority: urgent is red and low steps back. */
export const PRIORITY_TONE: Readonly<Record<TaskOut['priority'], StatusPillTone>> = Object.freeze({
  low: 'neutral',
  medium: 'info',
  high: 'warning',
  urgent: 'danger',
});

/** Tags typed as `stock, urgent`: trimmed, empty ones dropped, each once. */
export function parseTags(text: string): string[] {
  return [...new Set(text.split(',').map((tag) => tag.trim()).filter(Boolean))];
}

export function tagsText(tags: readonly string[]): string {
  return tags.join(', ');
}
