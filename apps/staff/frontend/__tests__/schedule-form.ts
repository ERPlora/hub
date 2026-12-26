// What the tests of the schedule dialog share: a schedule to edit and `setup()`, which opens the dialog for a person, new
// or on that schedule, with the business's working day when a test gives one.
import { picked } from '../../../../base/frontend/__tests__/date-time-fields';
import ScheduleFormModal from '../components/ScheduleFormModal.vue';
import type { ScheduleOut } from '../operations/schedules';
import type { SettingsOut } from '../operations/settings';
import { mountStaff, settle } from './mount-staff';

export type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; readonly?: boolean; required?: boolean; placeholder?: string; errorText?: string };

export const SUMMER: ScheduleOut = {
  id: 's1',
  member_id: 'm1',
  name: 'Summer',
  is_default: false,
  effective_from: '2026-06-01',
  effective_until: '2026-09-15',
  is_active: true,
  days: [{ weekday: 1, start_time: '08:00:00', end_time: '15:00:00', break_start: null, break_end: null }],
};

export interface ScheduleWindow {
  locale?: 'en' | 'es';
  /** A new one starts as «Default» (the person has none yet). */
  proposeDefault?: boolean;
  /** The business's working day, answered before the window opens. */
  settings?: SettingsOut;
}

export async function setup(schedule: ScheduleOut | null = null, { locale = 'en', proposeDefault = true, settings }: ScheduleWindow = {}) {
  const m = await mountStaff(ScheduleFormModal, { props: { open: false, memberId: 'm1', schedule, proposeDefault }, locale, path: '/staff/schedules' });
  if (settings) {
    await m.live();
    await m.result('staff.settings.get', settings);
  }
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`staff-schedule-form-${name}`) as Control;
  const day = (weekday: number, part: string) => m.inDoc(`staff-schedule-form-day-${weekday}-${part}`) as Control;
  /** What an hour of a day holds (`HH:MM`); `null` when the day shows no such field. */
  const hour = (weekday: number, part: string) => (day(weekday, part) ? picked(day(weekday, part)) : null);
  const save = () => m.inDoc('staff-schedule-form-submit') as Control;
  return { ...m, field, day, hour, save };
}
