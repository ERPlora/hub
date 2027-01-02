// SCHEDULE-F02 «Fijar el horario de un día»: «Edit» on a day (or its row) opens «Edit hours — {day}»
// with Day, Closed, Open 24 hours and the interval editor, and «Save day» sends
// `schedule.week.set_day`, which replaces the day's intervals. A line half filled is said in the form
// and nothing is sent; the server's refusal (overlaps…) goes under the intervals; what was typed stays.
import { describe, expect, it } from 'vitest';

import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import type { WeekDayOut } from '../../../../frontend/generated/operation-types/schedule';
import { unsavedChangesIn } from '../../../../base/frontend/lib/system-back';
import { click, ionChecked, ionValue, mountSchedule, settle } from '../__tests__/mount-schedule';
import DayHoursModal from './DayHoursModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; disabled?: boolean; errorText?: string };

const MONDAY: WeekDayOut = {
  weekday: 0,
  name: 'Monday',
  id: 'd0',
  is_set: true,
  is_closed: false,
  intervals: [
    { open_time: '10:00:00', close_time: '14:00:00' },
    { open_time: '17:00:00', close_time: '20:00:00' },
  ],
};
const SUNDAY: WeekDayOut = { weekday: 6, name: 'Sunday', id: 'd6', is_set: true, is_closed: true, intervals: [] };
const UNSET: WeekDayOut = { weekday: 2, name: 'Wednesday', id: null, is_set: false, is_closed: false, intervals: [] };

async function setup(day: WeekDayOut = MONDAY, locale: 'en' | 'es' = 'en') {
  const m = await mountSchedule(DayHoursModal, { props: { open: true, day }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  const control = (name: string) => m.inDoc(`schedule-day-form-${name}`) as Control;
  const submit = () => m.inDoc('schedule-day-form-submit') as Control;
  return { ...m, control, submit };
}

describe('DayHoursModal (SCHEDULE-F02)', () => {
  it('opens «Edit hours — {day}» with the day’s intervals and «Save day»', async () => {
    const s = await setup();
    expect(s.inDoc('schedule-day-form')?.getAttribute('aria-label')).toBe('Edit hours — Monday');
    expect(s.control('weekday').value).toBe(0);
    expect([s.control('closed').checked, s.control('open24h').checked]).toEqual([false, false]);
    expect([picked(s.inDoc('schedule-day-form-intervals-open-0')), picked(s.inDoc('schedule-day-form-intervals-close-1'))]).toEqual([
      '10:00',
      '20:00',
    ]);
    expect(s.submit().textContent?.trim()).toBe('Save day');
  });

  it('a closed day shows no interval; a day not set starts from 09:00–18:00', async () => {
    const closed = await setup(SUNDAY);
    expect(closed.control('closed').checked).toBe(true);
    expect(closed.inDoc('schedule-day-form-intervals-open-0')).toBeNull();
    const unset = await setup(UNSET);
    expect(picked(unset.inDoc('schedule-day-form-intervals-open-0'))).toBe('09:00');
  });

  it('«Save day» sends the day and its intervals, then closes', async () => {
    const s = await setup();
    s.answer(200, { week_starts_on: 1, confirmed: true, timezone: 'Europe/Madrid', days: [] });
    await click(s.submit());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/schedule/week/set_day',
        query: {},
        body: {
          weekday: 0,
          is_closed: false,
          intervals: [
            { open_time: '10:00', close_time: '14:00' },
            { open_time: '17:00', close_time: '20:00' },
          ],
        },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('another day in the selector re-titles the dialog and saves there', async () => {
    const s = await setup();
    s.answer(200, { week_starts_on: 1, confirmed: true, timezone: 'Europe/Madrid', days: [] });
    await ionValue(s.control('weekday'), 1);
    expect(s.inDoc('schedule-day-form')?.getAttribute('aria-label')).toBe('Edit hours — Tuesday');
    await click(s.submit());
    expect((s.sent()[0].body as { weekday: number }).weekday).toBe(1);
  });

  it('another day in the selector is told to the page, and that day handed back keeps what is in the window (hub#3911)', async () => {
    const s = await setup();
    await ionChecked(s.control('closed'), true);
    await ionValue(s.control('weekday'), 4);
    expect(s.wrapper.emitted('switchDay')).toEqual([[4]]);
    await s.wrapper.setProps({ day: { ...MONDAY, weekday: 4, name: 'Friday', id: 'd4' } });
    await settle();
    expect([s.control('weekday').value, s.control('closed').checked]).toEqual([4, true]);
  });

  it('a day handed over that the selector did not choose opens with its own hours', async () => {
    const s = await setup();
    await ionChecked(s.control('closed'), true);
    await s.wrapper.setProps({ day: UNSET });
    await settle();
    expect([s.inDoc('schedule-day-form')?.getAttribute('aria-label'), s.control('weekday').value, s.control('closed').checked]).toEqual([
      'Edit hours — Wednesday',
      2,
      false,
    ]);
  });

  it('Closed sends no interval; Open 24 hours sends 00:00–00:00', async () => {
    const s = await setup();
    s.answer(200, { week_starts_on: 1, confirmed: true, timezone: 'Europe/Madrid', days: [] });
    await ionChecked(s.control('open24h'), true);
    expect(s.inDoc('schedule-day-form-intervals-open-0')).toBeNull();
    await click(s.submit());
    expect(s.sent().at(-1)?.body).toEqual({ weekday: 0, is_closed: false, intervals: [{ open_time: '00:00', close_time: '00:00' }] });
    await s.wrapper.setProps({ open: true });
    await settle();
    await ionChecked(s.control('closed'), true);
    await click(s.submit());
    expect(s.sent().at(-1)?.body).toEqual({ weekday: 0, is_closed: true, intervals: [] });
  });

  it('a line half filled is said under the intervals until a time is picked, and nothing is sent', async () => {
    const s = await setup(UNSET);
    await click(s.inDoc('schedule-day-form-intervals-add'));
    await pick(s.inDoc('schedule-day-form-intervals-open-1'), '19:00');
    await click(s.submit());
    expect(s.sent()).toEqual([]);
    const said = () => s.inDoc('schedule-day-form-intervals-error')?.textContent?.trim();
    expect([said(), s.inDoc('schedule-day-form-error')?.textContent ?? null]).toEqual(['Enter opening and closing times, or mark it as closed', null]);
    await pick(s.inDoc('schedule-day-form-intervals-close-1'), '21:00');
    expect(said()).toBeUndefined();
  });

  it('the server’s refusal goes under the intervals, the dialog stays open with what was typed', async () => {
    const s = await setup();
    const overlap = 'Two intervals overlap (or one runs past midnight into another); adjust the times so they do not clash.';
    s.answer(422, { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { intervals: overlap } } });
    await pick(s.inDoc('schedule-day-form-intervals-open-1'), '13:00');
    await click(s.submit());
    expect(s.inDoc('schedule-day-form-intervals-error')?.textContent?.trim()).toBe(overlap);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    expect(picked(s.inDoc('schedule-day-form-intervals-open-1'))).toBe('13:00');
  });

  it('the server’s refusal of the intervals goes as soon as one of their times changes, or a line is removed', async () => {
    const s = await setup();
    const same = 'An interval cannot open and close at the same time; 12:00\u202fAM–12:00\u202fAM is open 24 hours.';
    const refused = () => s.answer(422, { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { intervals: same } } });
    const reason = () => s.inDoc('schedule-day-form-intervals-error')?.textContent?.trim();
    refused();
    await click(s.submit());
    expect(reason()).toBe(same);
    await ionValue(s.control('weekday'), 3);
    expect(reason()).toBe(same);
    await pick(s.inDoc('schedule-day-form-intervals-close-1'), '21:00');
    expect(reason()).toBeUndefined();

    refused();
    await click(s.submit());
    expect(reason()).toBe(same);
    await click(s.inDoc('schedule-day-form-intervals-remove-1'));
    expect(reason()).toBeUndefined();
  });

  it('speaks Spanish', async () => {
    const s = await setup(MONDAY, 'es');
    expect(s.inDoc('schedule-day-form')?.getAttribute('aria-label')).toBe('Editar horario — Lunes');
    expect([s.control('weekday').label, s.submit().textContent?.trim()]).toEqual(['Día', 'Guardar día']);
  });
});

describe('DayHoursModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('a day saved and closed holds nothing back', async () => {
    const s = await setup();
    await ionChecked(s.control('closed'), true);
    s.answer(200, { week_starts_on: 1, confirmed: true, timezone: 'Europe/Madrid', days: [] });
    await click(s.submit());
    expect(s.wrapper.props('open')).toBe(false);
    expect(unsavedChangesIn(s.inDoc('schedule-day-form')!)).toBeUndefined();
  });

  it('a changed hour alone asks; put back as loaded, it closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('schedule-day-form'),
      change: () => pick(s.inDoc('schedule-day-form-intervals-open-0'), '11:00'),
      restore: () => pick(s.inDoc('schedule-day-form-intervals-open-0'), '10:00'),
    });
  });

  it('the day as loaded closes; a change asks; restored as loaded closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('schedule-day-form'),
      change: () => ionChecked(s.control('closed'), true),
      restore: () => ionChecked(s.control('closed'), false),
    });
  });
});
