// What booking a series' dates tells the person (APPOINTMENT-F12, F13): only what happened — «3 appointments
// booked», «1 could not be booked», or that the window was already booked —, each
// skipped date with the server's reason (in the reader's language), and either the dates still to book (from
// `next_from`: «Book appointments» again) or, when nothing was in the window yet, the series' next date beyond it. Editing a
// series «from this occurrence on» (APPOINTMENT-F14) says only what happened, to whom
// and for which services the appointments now go (#256, #294), what kept its time, which new dates could not be booked and from which one they are still to book. Every count goes to the
// catalogue as `count`, so vue-i18n picks its singular or plural: «1 appointment booked», never «1 appointments».
import type { MaterializeOut, RecurringUpdatedOut, RecurringUpdateIn, SkippedOut } from '../../../../frontend/generated/operation-types/appointment';
import { formatDay } from './clock';

type Translate = (key: string, named?: Record<string, unknown>) => string;

export interface OutcomeText {
  summary: string;
  skipped: string[];
  more: string;
}

/** Each date left out, in words, with the server's reason. */
function datesWithWhy(dates: SkippedOut[], locale: string): string[] {
  return dates.map((skip) => `${formatDay(skip.occurrence_date, locale)}: ${skip.message}`);
}

/** The dates one run did not reach, from which one, and where to book them; empty when it booked them all. */
function stillToBook(nextFrom: string | null, t: Translate, locale: string): string {
  return nextFrom ? t('appointment.series.outcome.pendingFrom', { date: formatDay(nextFrom, locale) }) : '';
}

export function describeOutcome(outcome: MaterializeOut, t: Translate, locale: string): OutcomeText {
  const skipped = datesWithWhy(outcome.skipped, locale);
  let more = stillToBook(outcome.next_from, t, locale);
  if (!more && outcome.upcoming_date) more = t('appointment.series.outcome.upcoming', { date: formatDay(outcome.upcoming_date, locale) });
  const parts: string[] = [];
  if (outcome.booked) parts.push(t('appointment.series.outcome.booked', { count: outcome.booked }));
  if (skipped.length) parts.push(t('appointment.series.outcome.notBooked', { count: skipped.length }));
  let summary = parts.join(' · ');
  if (!summary && outcome.already_booked) summary = t('appointment.series.outcome.alreadyBooked', { count: outcome.already_booked });
  else if (!summary) summary = t('appointment.series.outcome.none', {});
  return { summary, skipped, more };
}

/** What a series edit changed besides the time: who does it and which services (as sent). */
export type SeriesChange = Pick<RecurringUpdateIn, 'staff_id' | 'services'>;

/** What an edit left out, counted and date by date: those that keep their time, then the new ones not booked. */
function leftOut(outcome: RecurringUpdatedOut, t: Translate, locale: string): { said: string[]; dates: string[] } {
  const said: string[] = [];
  const dates = datesWithWhy(outcome.skipped, locale);
  if (dates.length) said.push(t('appointment.series.outcome.notMoved', { count: dates.length }));
  if (outcome.not_booked.length) {
    const notBooked = t('appointment.series.outcome.notBooked', { count: outcome.not_booked.length });
    // Behind the dates that keep their time, its own go under its own words.
    if (dates.length) dates.push(`${notBooked}:`);
    else said.push(notBooked);
    dates.push(...datesWithWhy(outcome.not_booked, locale));
  }
  return { said, dates };
}

export function describeUpdate(
  outcome: RecurringUpdatedOut,
  change: SeriesChange,
  t: Translate,
  locale: string,
): OutcomeText {
  const handed = Boolean(change.staff_id);
  const serviced = Boolean(change.services?.length);
  const named = { count: outcome.moved, staff: outcome.recurring.staff_name, services: outcome.recurring.service_names };
  const parts: string[] = [];
  if (outcome.moved) {
    if (handed && serviced) parts.push(t('appointment.series.outcome.handedWithServices', named));
    else if (handed) parts.push(t('appointment.series.outcome.handed', { count: named.count, staff: named.staff }));
    else if (serviced) {
      parts.push(t('appointment.series.outcome.servicesChanged', { count: named.count, services: named.services }));
    } else parts.push(t('appointment.series.outcome.moved', { count: outcome.moved }));
  }
  if (outcome.booked) parts.push(t('appointment.series.outcome.newDates', { count: outcome.booked }));
  if (outcome.cancelled) parts.push(t('appointment.series.outcome.cancelled', { count: outcome.cancelled }));
  if (outcome.charged) parts.push(t('appointment.series.outcome.charged', { count: outcome.charged }));
  if (outcome.open_check) parts.push(t('appointment.series.outcome.openCheck', { count: outcome.open_check }));
  if (outcome.started) parts.push(t('appointment.series.outcome.started', { count: outcome.started }));
  const { said, dates } = leftOut(outcome, t, locale);
  parts.push(...said);
  return {
    summary: parts.length ? parts.join(' · ') : t('appointment.series.outcome.unchanged'),
    skipped: dates,
    more: stillToBook(outcome.next_from, t, locale),
  };
}

/** `text` as the one sentence its toast reads: the summary, the skipped dates after a colon, then what is left. */
export function outcomeSentence({ summary, skipped, more }: OutcomeText): string {
  const dates = skipped.length ? `${summary.endsWith(':') ? '' : ':'} ${skipped.join(' ')}` : '';
  return `${summary}${dates}${more ? ` ${more}` : ''}`;
}
