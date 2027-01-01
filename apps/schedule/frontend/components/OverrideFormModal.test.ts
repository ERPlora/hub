// SCHEDULE-F05 «Añadir un cambio temporal» and F13 «Corregir»: «New override» — From, To, Reason, Status
// (closed to begin with) and the interval editor when open — and «Add override»; a row opens «Edit ·
// {reason}» with «Save». It waits for both dates and a reason. A range over another override (409) is
// said under From, an end before the start (422) under To.
import { DateField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import type { OverrideOut } from '../../../../frontend/generated/operation-types/schedule';
import { click, ionValue, mountSchedule, settle } from '../__tests__/mount-schedule';
import OverrideFormModal from './OverrideFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; disabled?: boolean; errorText?: string; readonly?: boolean };

const SUMMER: OverrideOut = {
  id: 'o1',
  start_date: '2026-07-01',
  end_date: '2026-08-31',
  reason: 'Summer hours',
  is_closed: false,
  intervals: [{ open_time: '08:00:00', close_time: '15:00:00' }],
};

async function setup(override: OverrideOut | null = null, locale: 'en' | 'es' = 'en') {
  const m = await mountSchedule(OverrideFormModal, { props: { open: true, override }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  const field = (name: string) => m.inDoc(`schedule-override-form-${name}`) as Control;
  const submit = () => m.inDoc('schedule-override-form-submit') as Control;
  /** Picks the dates (`*_date`) in their calendar and types the rest. */
  async function fill(values: Record<string, string>) {
    for (const [name, value] of Object.entries(values)) {
      if (name.endsWith('_date')) await pick(field(name), value);
      else await ionValue(field(name), value, 'ionInput');
    }
  }
  return { ...m, field, submit, fill };
}

describe('OverrideFormModal (SCHEDULE-F05, F13)', () => {
  it('«New override»: From, To, Reason, Status closed and «Add override»', async () => {
    const s = await setup();
    expect(s.inDoc('schedule-override-form')?.getAttribute('aria-label')).toBe('New override');
    expect(['start_date', 'end_date', 'reason', 'status'].map((n) => s.field(n).label)).toEqual(['From', 'To', 'Reason', 'Status']);
    expect([s.field('start_date').readonly, s.field('end_date').readonly, s.field('status').value]).toEqual([true, true, 'closed']);
    // Both dates are the app's own calendar and both are needed: no «Clear».
    expect(s.wrapper.findAllComponents(DateField).map((date) => [date.props('testid'), date.props('required')])).toEqual([
      ['schedule-override-form-start_date', true],
      ['schedule-override-form-end_date', true],
    ]);
    expect(s.submit().textContent?.trim()).toBe('Add override');
  });

  it('waits for both dates and a reason, then sends schedule.override.create and closes', async () => {
    const s = await setup();
    s.answer(201, { ...SUMMER, id: 'o9' });
    await s.fill({ start_date: '2026-08-01', end_date: '2026-08-15' });
    expect(await markedOnPress(s.submit())).toEqual(['reason']);
    await s.fill({ reason: ' Holidays ' });
    expect(s.submit().disabled).toBe(false);
    await click(s.submit());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/schedule/overrides',
        query: {},
        body: { start_date: '2026-08-01', end_date: '2026-08-15', reason: 'Holidays', is_closed: true, intervals: [] },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('an override over another (409) is said under From, an end before the start (422) under To', async () => {
    const s = await setup();
    const clash = 'Those dates overlap the temporary change “Holidays” (08/01/2026 – 08/31/2026).';
    s.answer(409, { error: { code: 'schedule.override_overlaps', message: clash, fields: { start_date: clash } } });
    await s.fill({ start_date: '2026-08-20', end_date: '2026-09-05', reason: 'More' });
    await click(s.submit());
    expect(s.field('start_date').errorText).toBe(clash);
    s.answer(422, { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { end_date: 'The end date cannot be before the start date.' } } });
    await click(s.submit());
    expect(s.field('end_date').errorText).toBe('The end date cannot be before the start date.');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('«an end before the start» under To goes when From is corrected', async () => {
    const s = await setup();
    const backwards = 'The end date cannot be before the start date.';
    s.answer(422, { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { end_date: backwards } } });
    await s.fill({ start_date: '2027-07-20', end_date: '2027-07-10', reason: 'Works' });
    await click(s.submit());
    expect(s.field('end_date').errorText).toBe(backwards);

    await pick(s.field('start_date'), '2027-07-02');

    expect(s.field('end_date').errorText ?? '').toBe('');
  });

  it('open with a line half filled: said under the intervals until its time is picked, and nothing is sent', async () => {
    const s = await setup();
    await s.fill({ start_date: '2026-08-01', end_date: '2026-08-15', reason: 'Holidays' });
    await ionValue(s.field('status'), 'open');
    await pick(s.field('intervals-open-0'), '10:00');
    await click(s.submit());
    const said = () => s.inDoc('schedule-override-form-intervals-error')?.textContent?.trim();
    expect([said(), s.sent()]).toEqual(['Enter opening and closing times, or mark it as closed', []]);
    await pick(s.field('intervals-close-0'), '14:00');
    expect(said()).toBeUndefined();
  });

  it('a row opens «Edit · {reason}» with its hours, and «Save» sends schedule.override.update', async () => {
    const s = await setup(SUMMER);
    expect(s.inDoc('schedule-override-form')?.getAttribute('aria-label')).toBe('Edit · Summer hours');
    expect([picked(s.field('start_date')), picked(s.field('end_date')), s.field('reason').value, s.field('status').value]).toEqual([
      '2026-07-01',
      '2026-08-31',
      'Summer hours',
      'open',
    ]);
    expect([s.field('start_date').value, s.field('end_date').value]).toEqual(['07/01/2026', '08/31/2026']);
    s.answer(200, SUMMER);
    await s.fill({ end_date: '2026-09-15' });
    await click(s.submit());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/schedule/overrides/update',
        query: {},
        body: {
          id: 'o1',
          start_date: '2026-07-01',
          end_date: '2026-09-15',
          reason: 'Summer hours',
          is_closed: false,
          intervals: [{ open_time: '08:00', close_time: '15:00' }],
        },
      },
    ]);
  });

  it('speaks Spanish with the old words', async () => {
    const s = await setup(null, 'es');
    expect(s.inDoc('schedule-override-form')?.getAttribute('aria-label')).toBe('Nuevo cambio temporal');
    expect([s.field('start_date').label, s.field('end_date').label, s.field('reason').label, s.submit().textContent?.trim()]).toEqual([
      'Desde',
      'Hasta',
      'Motivo',
      'Añadir cambio temporal',
    ]);
  });
});

describe('OverrideFormModal: fields refused with the same words (hub#888)', () => {
  itTellsTheCorrectedFieldApart(['start_date', 'end_date', 'reason'], async (locale, refusal) => {
    const s = await setup(null, locale);
    await s.fill({ start_date: '2026-08-01', end_date: '2026-08-15', reason: 'Holidays' });
    s.answer(422, refusal);
    return { field: s.field, send: () => click(s.submit()), settle };
  }, 'end_date');
});

describe('OverrideFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('new: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('schedule-override-form'),
      change: () => s.fill({ reason: 'Holidays' }),
      restore: () => s.fill({ reason: '' }),
    });
  });

  it('correcting: as loaded closes; a change asks; restored as loaded closes again', async () => {
    const s = await setup(SUMMER);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('schedule-override-form'),
      change: () => s.fill({ reason: 'Short summer' }),
      restore: () => s.fill({ reason: SUMMER.reason }),
    });
  });
});
