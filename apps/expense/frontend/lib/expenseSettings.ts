// The expense settings as their form holds them (the emails as one text, the days as typed) and as the server takes
// them, the name of a sending's period and how the emails of the last sending ended.
import type { Ref } from 'vue';

import { addressList } from '../../../../base/frontend/lib/addresses';
import type { ExpenseSettings, ExpenseSettingsPatch, LastSend, PeriodEmail, SendEvery } from '../operations/settings';

export interface SettingsForm {
  send_enabled: boolean;
  send_to: string;
  send_every: SendEvery;
  remind_enabled: boolean;
  remind_days: string;
}

/** What a section of the page reads of the page's `useSettingsForm`. */
export interface SettingsState {
  readonly form: Readonly<Ref<SettingsForm | null>>;
  readonly fieldErrors: Readonly<Ref<Readonly<Record<string, string>>>>;
  set<K extends keyof SettingsForm>(field: K, value: SettingsForm[K]): void;
}

/** What «Save» sends: the touched fields, the emails still as typed and the days as a number when they are one. */
export type SettingsChanges = Partial<Omit<SettingsForm, 'remind_days'> & { remind_days: number | string }>;

export function toForm(settings: ExpenseSettings): SettingsForm {
  return {
    send_enabled: settings.send_enabled,
    send_to: settings.send_to.join(', '),
    send_every: settings.send_every,
    remind_enabled: settings.remind_enabled,
    remind_days: String(settings.remind_days),
  };
}

export function toServer(changes: SettingsChanges): ExpenseSettingsPatch {
  const { send_to: typed, ...rest } = changes;
  const patch = { ...rest } as ExpenseSettingsPatch;
  if (typed !== undefined) patch.send_to = addressList(typed);
  return patch;
}

function day(value: string): Date {
  const [year, month, date] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date));
}

/** «1 ene 2027», «Jan 1, 2027». */
export function dayLabel(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(day(value));
}

/** «oct–dic 2026» for a quarter, «nov 2026» for a month. */
export function periodLabel(from: string, to: string, locale: string): string {
  const format = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return format.formatRange(day(from), day(to));
}

export interface SentEmails {
  sent: number;
  going: number;
  failed: PeriodEmail[];
}

export function emailsOf(last: LastSend): SentEmails {
  return {
    sent: last.emails.filter((email) => email.status === 'sent').length,
    going: last.emails.filter((email) => email.status === 'queued' || email.status === 'sending').length,
    failed: last.emails.filter((email) => email.status === 'failed'),
  };
}
