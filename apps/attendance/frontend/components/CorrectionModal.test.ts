// ATTENDANCE-F08 (correct a working day with its reason): «Correct» on a row opens «Correct working day»
// with the clock-in and clock-out in business time (an empty clock-out reopens the day) and a mandatory
// reason. The screen checks first what it can (a clock-out after the clock-in, a reason of 3) and sends
// `attendance.record.correct`; an untouched time keeps the stored instant, a changed one goes as the
// business's wall clock. The server's refusal (an overlap, a second open day) stays in the dialog.
import { DateTimeField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { click, errorFrame, ionValue, mountAttendance, settle } from '../__tests__/mount-attendance';
import type { RecordOut } from '../../../../frontend/generated/operation-types/attendance';
import CorrectionModal from './CorrectionModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; type?: string; errorText?: string; disabled?: boolean; readonly?: boolean };

const DAY: RecordOut = {
  id: 'r1',
  member_id: 'm1',
  member_name: 'Bea Ruiz',
  work_date: '2026-10-05',
  clock_in_at: '2026-10-05T07:02:41.123456Z',
  clock_out_at: '2026-10-05T15:05:03Z',
  status: 'closed',
  source: 'shared',
  in_distance_m: null,
  in_within_radius: null,
  out_distance_m: null,
  out_within_radius: null,
  location: '',
  note: '',
  break_count: 0,
  break_seconds: 0,
  worked_seconds: 28942,
  worked_time: '8:02',
  break_minutes: 0,
  break_started_at: null,
  correction_count: 0,
  as_of: '2026-10-06T08:30:00Z',
};

async function setup(record: RecordOut = DAY, locale: 'en' | 'es' = 'en', timezone: string | null = 'Europe/Madrid') {
  const m = await mountAttendance(CorrectionModal, { props: { open: false, record, team: true }, locale, path: '/attendance/records' });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.live();
  if (timezone) await m.result('base.business.get', { timezone });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`attendance-correct-${name}`) as Control;
  const save = () => m.inDoc('attendance-correct-submit') as Control;
  /** What a time (`clock_in`, `clock_out`) holds, `YYYY-MM-DDTHH:MM` or '': its day and its time together. */
  const when = (name: string) => {
    const [day, time] = [picked(field(`${name}-date`)), picked(field(`${name}-time`))];
    return day && time ? `${day}T${time}` : '';
  };
  /** Picks a time's day and its time, as a person does in its two fields. */
  async function pickAt(name: string, value: string) {
    const [day, time] = value.split('T');
    await pick(field(`${name}-date`), day);
    await pick(field(`${name}-time`), time);
  }
  /** Empties a time: its day and its time cleared. */
  async function clear(name: string) {
    await pick(field(`${name}-date`), '');
    await pick(field(`${name}-time`), '');
  }
  return { ...m, field, save, when, pickAt, clear };
}

describe('CorrectionModal (ATTENDANCE-F08)', () => {
  it("shows each time on the business's clock and keeps an untouched one to the second (hub#779)", async () => {
    const s = await setup(DAY, 'en', 'Atlantic/Canary');
    // 07:02 UTC is 08:02 in the Canaries in October (UTC+1), 09:02 in Madrid.
    expect([s.when('clock_in'), s.when('clock_out')]).toEqual(['2026-10-05T08:02', '2026-10-05T16:05']);
    s.answerBy({ '/api/attendance/records/correct': [200, DAY] });
    await s.pickAt('clock_out', '2026-10-05T16:30');
    await ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput');
    await click(s.save());
    await settle();
    expect(s.sent()[0].body).toMatchObject({ clock_in_at: DAY.clock_in_at, clock_out_at: '2026-10-05T16:30' });
  });

  it('cannot be saved until the business says its zone: what is typed is read on its clock (hub#779)', async () => {
    const s = await setup(DAY, 'en', null);
    expect(s.save().disabled).toBe(true);
    await ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput');
    await s.result('base.business.get', { timezone: 'Atlantic/Canary' });
    await settle();
    expect(s.save().disabled).toBe(false);
    // Filled again on the business's clock, and what was written stays.
    expect([s.when('clock_in'), s.when('clock_out'), s.field('reason').value]).toEqual([
      '2026-10-05T08:02',
      '2026-10-05T16:05',
      'Forgot to clock out',
    ]);
  });

  it('says why it cannot be saved when the zone cannot be read, and lets it go when it can (hub#779)', async () => {
    const s = await setup(DAY, 'en', null);
    expect(s.inDoc('attendance-correct-zone-unread')).toBeNull();
    s.net.lastStream().push(errorFrame(s.subId('base.business.get'), 'base.boom'));
    await settle();
    expect(s.save().disabled).toBe(true);
    expect(s.inDoc('attendance-correct-zone-unread')?.textContent).toContain("The business's time zone could not be read");
    // It is why «Save» is off, not the refusal of a try: writing the reason does not take it away.
    s.field('reason').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput');
    expect(s.inDoc('attendance-correct-zone-unread')).not.toBeNull();
    await s.result('base.business.get', { timezone: 'Atlantic/Canary' });
    await settle();
    expect(s.save().disabled).toBe(false);
    expect(s.inDoc('attendance-correct-zone-unread')).toBeNull();
  });

  it('says it in Spanish too (hub#779)', async () => {
    const s = await setup(DAY, 'es', null);
    s.net.lastStream().push(errorFrame(s.subId('base.business.get'), 'base.boom'));
    await settle();
    expect(s.inDoc('attendance-correct-zone-unread')?.textContent).toContain('No se ha podido leer la zona horaria del negocio');
  });

  it('a time typed before the business says its zone stays as it was typed (hub#779)', async () => {
    const s = await setup(DAY, 'en', null);
    await s.pickAt('clock_out', '2026-10-05T16:30');
    await s.result('base.business.get', { timezone: 'Atlantic/Canary' });
    await settle();
    expect(s.when('clock_out')).toBe('2026-10-05T16:30');
  });

  it('shows the day and its times in business time, with an empty reason', async () => {
    const s = await setup();
    expect(s.inDoc('attendance-correct')?.getAttribute('aria-label')).toBe('Correct working day');
    expect(s.inDoc('attendance-correct-day')?.textContent).toContain('Bea Ruiz');
    // Each time is a day and a time picked in the app's calendar, never the device's picker.
    expect([s.when('clock_in'), s.when('clock_out')]).toEqual(['2026-10-05T09:02', '2026-10-05T17:05']);
    expect([s.field('clock_in-date').label, s.field('clock_in-time').label]).toEqual(['Clock-in', 'Time']);
    expect([s.field('clock_in-date').value, s.field('clock_in-time').value]).toEqual(['10/05/2026', expect.stringMatching(/^9:02\sAM$/)]);
    expect([s.field('clock_in-date').readonly, s.field('clock_out-time').readonly]).toEqual([true, true]);
    expect(s.field('clock_out-date').label).toBe('Clock-out');
    expect(s.wrapper.findAllComponents(DateTimeField)[1].props('helperText')).toBe('Leave it empty if the working day is still open.');
    expect(s.field('reason').value).toBe('');
    expect(s.save().textContent?.trim()).toBe('Save correction');
  });

  it('keeps the stored instant of an untouched time and sends a changed one as business time', async () => {
    const s = await setup();
    s.answerBy({ '/api/attendance/records/correct': [200, { ...DAY, clock_out_at: '2026-10-05T14:30:00Z' }] });
    await s.pickAt('clock_out', '2026-10-05T16:30');
    await ionValue(s.field('reason'), '  Forgot to clock out ', 'ionInput');
    await click(s.save());
    await settle();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/attendance/records/correct',
        query: {},
        body: { record_id: 'r1', clock_in_at: '2026-10-05T07:02:41.123456Z', clock_out_at: '2026-10-05T16:30', reason: 'Forgot to clock out' },
      },
    ]);
    expect(s.wrapper.emitted('corrected')).toHaveLength(1);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('an empty clock-out reopens the day', async () => {
    const s = await setup();
    s.answerBy({ '/api/attendance/records/correct': [200, { ...DAY, clock_out_at: null, status: 'open' }] });
    await s.clear('clock_out');
    await ionValue(s.field('reason'), 'Still working', 'ionInput');
    await click(s.save());
    await settle();
    expect((s.sent()[0].body as { clock_out_at: unknown }).clock_out_at).toBeNull();
  });

  it('checks before sending: a clock-out after the clock-in and a reason of at least 3', async () => {
    const s = await setup();
    await s.pickAt('clock_out', '2026-10-05T08:00');
    await ionValue(s.field('reason'), 'ab', 'ionInput');
    await click(s.save());
    await settle();
    expect(s.sent()).toEqual([]);
    expect(s.field('clock_out-date').errorText).toBe('The clock-out must be after the clock-in.');
    expect(s.field('reason').errorText).toBe('Write a reason of at least 3 characters.');
    await pick(s.field('clock_in-date'), '');
    await click(s.save());
    await settle();
    expect(s.field('clock_in-date').errorText).toBe('Enter the clock-in date and time.');
  });

  it('what the screen judged goes as soon as its field is corrected; the other keeps its own, and nothing is said on top', async () => {
    const s = await setup();
    const said = () => [s.field('clock_out-date').errorText || '', s.field('reason').errorText || '', s.inDoc('attendance-correct-error')?.textContent ?? null];
    const AFTER = 'The clock-out must be after the clock-in.';
    const REASON = 'Write a reason of at least 3 characters.';
    await s.pickAt('clock_out', '2026-10-05T08:00');
    await ionValue(s.field('reason'), 'ab', 'ionInput');
    await click(s.save());
    await settle();
    expect(said()).toEqual([AFTER, REASON, null]);
    await pick(s.field('clock_out-time'), '20:00');
    expect(said()).toEqual(['', REASON, null]);
    await click(s.save());
    await settle();
    expect(said()).toEqual(['', REASON, null]);
  });

  it('a clock-out put back before the clock-in after it was corrected is refused again under it, and nothing is sent (hub#3322)', async () => {
    const s = await setup();
    const AFTER = 'The clock-out must be after the clock-in.';
    await ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput');
    await s.pickAt('clock_out', '2026-10-05T08:55');
    await click(s.save());
    await settle();
    expect(s.field('clock_out-date').errorText).toBe(AFTER);
    await pick(s.field('clock_out-time'), '09:04');
    expect(s.field('clock_out-date').errorText || '').toBe('');
    await pick(s.field('clock_out-time'), '08:45');
    await click(s.save());
    await settle();
    expect([s.field('clock_out-date').errorText, s.sent()]).toEqual([AFTER, []]);
  });

  it('the server’s refusal stays in the dialog', async () => {
    const s = await setup();
    s.answerBy({
      '/api/attendance/records/correct': [409, { error: { code: 'attendance.overlap', message: 'These hours overlap another working day of this person.' } }],
    });
    await ionValue(s.field('reason'), 'Moved', 'ionInput');
    await click(s.save());
    await settle();
    expect(s.inDoc('attendance-correct-error')?.textContent).toContain('These hours overlap another working day of this person.');
    expect(s.wrapper.emitted('corrected')).toBeUndefined();
  });

  it('another open working day is said under the clock-out, and goes once the day is given one', async () => {
    const s = await setup();
    const OPEN = 'That person already has another open working day: this one cannot be reopened.';
    s.answerBy({
      '/api/attendance/records/correct': [409, { error: { code: 'attendance.second_open_day', message: OPEN, fields: { clock_out_at: OPEN } } }],
    });
    await s.clear('clock_out');
    await ionValue(s.field('reason'), 'Still working', 'ionInput');
    await click(s.save());
    await settle();
    const said = () => [s.field('clock_out-date').errorText || '', s.inDoc('attendance-correct-error')?.textContent ?? null];
    expect(said()).toEqual([OPEN, null]);
    await s.pickAt('clock_out', '2026-10-05T17:00');
    expect(said()).toEqual(['', null]);
  });

  // Only the day or only the time of the clock-out is no empty clock-out: it neither reopens the day nor closes the window.
  const HALF = 'Pick both the clock-out day and time, or clear them to leave the working day open.';
  const OPEN: RecordOut = { ...DAY, clock_out_at: null, status: 'open' };
  const clockOutsSent = (s: Awaited<ReturnType<typeof setup>>) =>
    s.sent().map((request) => (request.body as { clock_out_at: unknown }).clock_out_at);

  it.each([
    ['an open day, only the day picked', OPEN, 'date', '2026-10-05'],
    ['an open day, only the time picked', OPEN, 'time', '17:30'],
    ['a closed day, its time cleared', DAY, 'time', ''],
  ])('%s: nothing is sent and the clock-out says what is missing (hub#3949)', async (_case, record, half, value) => {
    const s = await setup(record);
    s.answerBy({ '/api/attendance/records/correct': [200, DAY] });
    await pick(s.field(`clock_out-${half}`), value);
    await ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput');
    await click(s.save());
    await settle();
    expect(clockOutsSent(s)).toEqual([]);
    expect([s.field('clock_out-date').errorText, s.wrapper.emitted('update:open')]).toEqual([HALF, undefined]);
  });

  it('a half clock-out completed is sent whole (hub#3949)', async () => {
    const s = await setup(OPEN);
    s.answerBy({ '/api/attendance/records/correct': [200, DAY] });
    await ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput');
    await pick(s.field('clock_out-date'), '2026-10-05');
    await click(s.save());
    await settle();
    expect(clockOutsSent(s)).toEqual([]);
    await pick(s.field('clock_out-time'), '17:30');
    expect(s.field('clock_out-date').errorText || '').toBe('');
    await click(s.save());
    await settle();
    expect(clockOutsSent(s)).toEqual(['2026-10-05T17:30']);
  });

  it('a window closed with a half clock-out opens again with an empty one (hub#3949)', async () => {
    const s = await setup(OPEN);
    s.answerBy({ '/api/attendance/records/correct': [200, OPEN] });
    await pick(s.field('clock_out-date'), '2026-10-05');
    await s.wrapper.setProps({ open: false });
    await settle();
    await s.wrapper.setProps({ open: true });
    await settle();
    expect([s.when('clock_out'), picked(s.field('clock_out-date'))]).toEqual(['', '']);
    await ionValue(s.field('reason'), 'Still working', 'ionInput');
    await click(s.save());
    await settle();
    expect(clockOutsSent(s)).toEqual([null]);
  });

  it('a half clock-out cleared again is empty, and reopens the day (hub#3949)', async () => {
    const s = await setup(OPEN);
    s.answerBy({ '/api/attendance/records/correct': [200, OPEN] });
    await ionValue(s.field('reason'), 'Still working', 'ionInput');
    await pick(s.field('clock_out-time'), '17:30');
    await pick(s.field('clock_out-time'), '');
    await click(s.save());
    await settle();
    expect(clockOutsSent(s)).toEqual([null]);
  });

  it('says what is missing of the clock-out in Spanish too (hub#3949)', async () => {
    const s = await setup(OPEN, 'es');
    await pick(s.field('clock_out-date'), '2026-10-05');
    await ionValue(s.field('reason'), 'Olvidó fichar la salida', 'ionInput');
    await click(s.save());
    await settle();
    expect(clockOutsSent(s)).toEqual([]);
    expect(s.field('clock_out-date').errorText).toBe('Elige el día y la hora de la salida, o bórralos para dejar la jornada abierta.');
  });

  it('speaks Spanish', async () => {
    const s = await setup(DAY, 'es');
    expect([s.field('clock_out-date').label, s.field('clock_out-time').label]).toEqual(['Salida', 'Hora']);
    expect(s.wrapper.findAllComponents(DateTimeField)[1].props('helperText')).toBe('Déjala vacía si la jornada sigue abierta.');
    expect(s.save().textContent?.trim()).toBe('Guardar corrección');
  });
});

describe('CorrectionModal: fields refused with the same words (hub#888)', () => {
  // Each time and the reason refused by the server under their own keys (`clock_in_at`, `clock_out_at`, `reason`).
  const FIELD_OF: Record<string, string> = { clock_in_at: 'clock_in-date', clock_out_at: 'clock_out-date' };
  itTellsTheCorrectedFieldApart(['clock_in_at', 'clock_out_at', 'reason'], async (locale, refusal) => {
    const s = await setup(DAY, locale);
    await ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput');
    s.answerBy({ '/api/attendance/records/correct': [422, refusal] });
    return { field: (key) => s.field(FIELD_OF[key] ?? key), send: () => click(s.save()), settle };
  }, 'clock_out_at');
});

describe('CorrectionModal: Android Back with unsaved changes (hub#1031, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('attendance-correct'),
      change: () => ionValue(s.field('reason'), 'Forgot to clock out', 'ionInput'),
      restore: () => ionValue(s.field('reason'), '', 'ionInput'),
    });
  });

  it("a time changed by hand asks; the business's clock answering after it opened does not", async () => {
    const s = await setup(DAY, 'en', null);
    const { unsavedChangesIn } = await import('../../../../base/frontend/lib/system-back');
    const overlay = s.inDoc('attendance-correct')!;
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await s.result('base.business.get', { timezone: 'Atlantic/Canary' });
    await settle();
    expect(s.when('clock_in')).toBe('2026-10-05T08:02');
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await s.pickAt('clock_in', '2026-10-05T08:30');
    expect(unsavedChangesIn(overlay)).toBeDefined();
  });

  // An open day: a clock-out with only its day or only its time picked leaves the value empty, as it opened (hub#3933).
  const OPEN_DAY: RecordOut = { ...DAY, clock_out_at: null, status: 'open' };
  const asksWhileHalf = async (half: 'date' | 'time', value: string) => {
    const s = await setup(OPEN_DAY);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('attendance-correct'),
      change: () => pick(s.field(`clock_out-${half}`), value),
      restore: () => pick(s.field(`clock_out-${half}`), ''),
    });
  };

  it('only the day of the clock-out of an open day: Back, «Cancel», the «×», Escape and a tap outside ask', async () => {
    await asksWhileHalf('date', '2026-10-05');
  });

  it('only the time of the clock-out of an open day asks too', async () => {
    await asksWhileHalf('time', '23:45');
  });

  it('an open day as opened closes at once on each way out', async () => {
    const { expectUntouchedWindowClosesAtOnce } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUntouchedWindowClosesAtOnce(await setup(OPEN_DAY), 'attendance-correct');
  });
});
