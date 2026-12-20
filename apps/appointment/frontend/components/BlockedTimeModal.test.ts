// APPOINTMENT-F16 «Bloquear tiempo en la agenda», from the agenda (the market: Treatwell, Fresha): a break, a lunch, a
// meeting… for one professional or the whole business, from one time to another or whole days, once or repeating until
// a day. A block opens to change it or remove it; one that repeats asks first «This one only» or «This and the
// following ones», and a change of its repetition can only apply from its date on. A refusal stays in the dialog.
import { DateField, FormModal, TimeField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { LUNCH, REPEATED } from '../__tests__/blocks';
import { click, ionChecked, ionValue, mountAppointment, settle } from '../__tests__/mount-appointment';
import BlockedTimeModal from './BlockedTimeModal.vue';

const PRESET = { day: '2026-12-09', time: '14:00', staffId: 's1', staffName: 'Ana López' };

async function setup(props: Record<string, unknown>, locale: 'en' | 'es' = 'en') {
  const m = await mountAppointment(BlockedTimeModal, { props: { open: false, block: null, preset: null, ...props }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  /** Chooses `value` in the day or time field `testid`, as its calendar or clock would. */
  const pick = async (testid: string, value: string) => {
    const fields = [...m.wrapper.findAllComponents(DateField), ...m.wrapper.findAllComponents(TimeField)];
    fields.find((field) => (field.props() as { testid?: string }).testid === testid)?.vm.$emit('update:modelValue', value);
    await settle();
  };
  /** The types the dialog offers, each with what it reads. */
  const kinds = () =>
    [...(m.inDoc('appointment-block-type')?.querySelectorAll('ion-select-option') ?? [])].map((option) => [
      (option as HTMLIonSelectOptionElement).value,
      option.innerHTML.trim(),
    ]);
  const sentBodies = () => m.sent().filter((call) => call.path.startsWith('/api/appointment/blocked_times'));
  return { ...m, pick, kinds, sentBodies };
}

describe('BlockedTimeModal: a new block', () => {
  it('blocks the slot tapped for its professional, an hour long, and says so', async () => {
    const s = await setup({ preset: PRESET });
    expect(s.wrapper.getComponent(FormModal).props('title')).toBe('Block time');
    await ionValue(s.inDoc('appointment-block-title'), 'Team lunch', 'ionInput');
    await ionValue(s.inDoc('appointment-block-type'), 'lunch');
    s.answer(200, { ...LUNCH, title: 'Team lunch' });
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()).toEqual([
      {
        method: 'POST',
        path: '/api/appointment/blocked_times',
        query: {},
        body: {
          title: 'Team lunch',
          block_type: 'lunch',
          start: '2026-12-09T14:00',
          end: '2026-12-09T15:00',
          all_day: false,
          staff_id: 's1',
          repeat: null,
        },
      },
    ]);
    expect(s.wrapper.emitted('outcome')).toEqual([['Time blocked.']]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('waits for its hours, and an untitled block takes its type’s name', async () => {
    const s = await setup({ preset: { day: '2026-12-09' } });
    expect(s.wrapper.getComponent(FormModal).props('submitDisabled')).toBe(true);
    expect(s.wrapper.getComponent(FormModal).props('submitHint')).toBe('Choose when it starts and ends.');
    await s.pick('appointment-block-start', '09:00');
    await s.pick('appointment-block-end', '09:30');
    expect(s.wrapper.getComponent(FormModal).props('submitDisabled')).toBe(false);
    s.answer(200, LUNCH);
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()[0].body).toMatchObject({ title: 'Break', block_type: 'break', staff_id: null });
  });

  it('a whole day goes from its day to its last day, without hours; moving the day moves the last one', async () => {
    const s = await setup({ preset: PRESET });
    expect(s.inDoc('appointment-block-last-day')).toBeNull();
    await ionChecked(s.inDoc('appointment-block-all-day'), true);
    expect(s.inDoc('appointment-block-start')).toBeNull();
    await s.pick('appointment-block-last-day', '2026-12-10');
    await s.pick('appointment-block-day', '2026-12-16');
    s.answer(200, LUNCH);
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()[0].body).toMatchObject({ start: '2026-12-16T00:00', end: '2026-12-17T00:00', all_day: true });
  });

  it('repeats until a day', async () => {
    const s = await setup({ preset: PRESET });
    await ionValue(s.inDoc('appointment-block-repeats'), 'weekly');
    expect(s.wrapper.getComponent(FormModal).props('submitHint')).toBe('Choose the last day it repeats.');
    await s.pick('appointment-block-until', '2027-01-27');
    s.answer(200, REPEATED);
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()[0].body).toMatchObject({ repeat: { frequency: 'weekly', until: '2027-01-27' } });
  });

  it('keeps a refusal in the dialog, and speaks Spanish', async () => {
    const s = await setup({ preset: PRESET }, 'es');
    expect(s.wrapper.getComponent(FormModal).props('title')).toBe('Bloquear tiempo');
    expect(s.kinds()).toEqual([
      ['break', 'Descanso'],
      ['lunch', 'Comida'],
      ['meeting', 'Reunión'],
      ['maintenance', 'Mantenimiento'],
      ['other', 'Otro'],
    ]);
    s.answer(422, { error: { code: 'invalid_payload', message: 'El final no puede ser anterior al inicio.' } });
    await click(s.inDoc('appointment-block-submit'));
    expect(s.inDoc('appointment-block-error')?.textContent).toContain('El final no puede ser anterior al inicio.');
    expect(s.wrapper.emitted('outcome')).toBeUndefined();
  });

  it('«the end before the start» under Ends goes when Starts is corrected', async () => {
    const s = await setup({ preset: PRESET });
    const backwards = 'The end cannot be before the start.';
    await s.pick('appointment-block-start', '11:00');
    await s.pick('appointment-block-end', '10:00');
    s.answer(422, { error: { code: 'invalid_payload', message: backwards, fields: { end: backwards } } });
    await click(s.inDoc('appointment-block-submit'));
    const end = () => s.inDoc('appointment-block-end') as HTMLElement & { errorText?: string };
    expect(end().errorText).toBe(backwards);

    await pick(s.inDoc('appointment-block-start'), '09:30');

    expect(end().errorText ?? '').toBe('');
  });
});

describe('BlockedTimeModal: a block that is there', () => {
  it('a holiday made by the assistant keeps its type among the ones offered', async () => {
    const s = await setup({ block: { ...LUNCH, block_type: 'holiday' } });
    expect(s.kinds().map(([kind]) => kind)).toEqual(['break', 'lunch', 'meeting', 'maintenance', 'other', 'holiday']);
    expect(s.kinds().at(-1)).toEqual(['holiday', 'Holiday']);
  });

  it('opens with what it is; a single one changes on its own and has no repetition to change', async () => {
    const s = await setup({ block: LUNCH });
    expect((s.inDoc('appointment-block-type') as HTMLIonSelectElement).value).toBe('lunch');
    expect(s.kinds()).toHaveLength(5);
    expect(s.wrapper.getComponent(FormModal).props('title')).toBe('Blocked time');
    expect(s.inDoc('appointment-block-repeats')).toBeNull();
    await s.pick('appointment-block-end', '15:30');
    s.answer(200, LUNCH);
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()[0]).toMatchObject({
      path: '/api/appointment/blocked_times/update',
      body: { id: 'b1', end: '2026-12-09T15:30', scope: 'one' },
    });
    expect(s.wrapper.emitted('outcome')).toEqual([['Block changed.']]);
  });

  it('a repeating one asks first: «This one only» changes that date alone', async () => {
    const s = await setup({ block: REPEATED });
    await s.pick('appointment-block-end', '15:30');
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()).toEqual([]);
    s.answer(200, REPEATED);
    await click(s.inDoc('appointment-block-scope-this'));
    expect(s.sentBodies()[0].body).toEqual({
      id: 'b2',
      title: 'Lunch',
      block_type: 'lunch',
      start: '2026-12-09T14:00',
      end: '2026-12-09T15:30',
      all_day: false,
      staff_id: 's1',
      scope: 'one',
    });
  });

  it('«This and the following ones» changes them with their repetition', async () => {
    const s = await setup({ block: REPEATED });
    await click(s.inDoc('appointment-block-submit'));
    s.answer(200, REPEATED);
    await click(s.inDoc('appointment-block-scope-following'));
    expect(s.sentBodies()[0].body).toMatchObject({ scope: 'following', repeat: { frequency: 'daily', until: '2026-12-31' } });
  });

  it('a change of its repetition applies from that date on without asking', async () => {
    const s = await setup({ block: REPEATED });
    await s.pick('appointment-block-until', '2027-01-15');
    s.answer(200, REPEATED);
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()[0].body).toMatchObject({ scope: 'following', repeat: { frequency: 'daily', until: '2027-01-15' } });
  });

  it('one with hours over several days shows its last day and keeps it', async () => {
    const weekend = { ...LUNCH, start: '2026-12-11T18:00:00+01:00', end: '2026-12-14T09:00:00+01:00' };
    const s = await setup({ block: weekend });
    expect(s.inDoc('appointment-block-last-day')).not.toBeNull();
    s.answer(200, weekend);
    await click(s.inDoc('appointment-block-submit'));
    expect(s.sentBodies()[0].body).toMatchObject({ start: '2026-12-11T18:00', end: '2026-12-14T09:00' });
  });

  it('a single one is removed after a confirmation; its icon says what it does', async () => {
    const s = await setup({ block: LUNCH });
    const remove = s.inDoc('appointment-block-remove');
    expect([remove?.getAttribute('aria-label'), remove?.getAttribute('title'), remove?.textContent?.trim()]).toEqual([
      'Remove block',
      'Remove block',
      '',
    ]);
    await click(remove);
    expect(s.sentBodies()).toEqual([]);
    s.answer(200, { id: 'b1' });
    await click(s.inDoc('appointment-block-remove-confirm-submit'));
    expect(s.sentBodies()[0]).toMatchObject({ path: '/api/appointment/blocked_times/delete', body: { id: 'b1', scope: 'one' } });
    expect(s.wrapper.emitted('outcome')).toEqual([['Block removed.']]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('removing a repeating one asks which dates', async () => {
    const s = await setup({ block: REPEATED });
    await click(s.inDoc('appointment-block-remove'));
    s.answer(200, { id: 'b2' });
    await click(s.inDoc('appointment-block-scope-following'));
    expect(s.sentBodies()[0]).toMatchObject({ path: '/api/appointment/blocked_times/delete', body: { id: 'b2', scope: 'following' } });
  });
});
