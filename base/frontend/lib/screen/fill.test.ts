// A value goes into a field as a person puts it there, by the kind of field it is, and the page's own model hears it:
// typed into the box of a text field, chosen among the options of a choice, ticked, picked in the calendar or the clock
// of a date or time field, and searched and chosen in a list.
import { Combo, type ComboOption, DateField, TimeField } from '@erplora/ui/components';
import { IonCheckbox, IonInput, IonPopover, IonRadio, IonRadioGroup, IonSegment, IonSegmentButton, IonSelect, IonSelectOption, IonTextarea, IonToggle } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Component, h, ref } from 'vue';

import { mountScreen } from './__tests__/screen';
import { type Field, fieldsIn } from './fields';
import { fillField } from './fill';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/overlay-elements')).ionicWithOverlayElements(importOriginal));

afterEach(() => vi.useRealTimers());

/** Mounts one field bound to a model, in a form; the model and the field to fill. */
async function bound(component: Component, props: Record<string, unknown> = {}, slot?: () => unknown) {
  const model = ref<unknown>('modelValue' in props ? props.modelValue : '');
  const heard: Event[] = [];
  const { page } = await mountScreen(() =>
    h('form', { onInput: (event: Event) => heard.push(event) }, [
      h(component, { ...props, modelValue: model.value, 'onUpdate:modelValue': (value: unknown) => (model.value = value) }, slot),
    ]),
  );
  return { model, heard, field: fieldsIn(page)[0] as Field };
}

const options = () => [h(IonSelectOption, { value: 'web' }, () => 'Web'), h(IonSelectOption, { value: 'phone' }, () => 'Phone call')];

describe('fillField: what is typed', () => {
  it('types into a text field, which its model and the form around it hear', async () => {
    const { model, heard, field } = await bound(IonInput, { label: 'Name' });
    await fillField(field, 'Marta Ruiz');
    expect(model.value).toBe('Marta Ruiz');
    expect(heard.length).toBeGreaterThan(0);
  });

  it('types a number and a long text', async () => {
    const guests = await bound(IonInput, { label: 'Guests', type: 'number' });
    await fillField(guests.field, 4);
    expect(String(guests.model.value)).toBe('4');
    const notes = await bound(IonTextarea, { label: 'Notes' });
    await fillField(notes.field, 'By the window, please');
    expect(notes.model.value).toBe('By the window, please');
  });
});

describe('fillField: a choice', () => {
  it('chooses the option called so, whatever its case and accents, or the only one with those words', async () => {
    const { model, field } = await bound(IonSelect, { label: 'Channel', modelValue: 'web' }, options);
    await fillField(field, 'PHONE call');
    expect(model.value).toBe('phone');
    await fillField(field, 'web');
    expect(model.value).toBe('web');
    await fillField(field, 'call');
    expect(model.value).toBe('phone');
  });

  it('says the options when the value is none of them', async () => {
    const { model, field } = await bound(IonSelect, { label: 'Channel', modelValue: 'web' }, options);
    await expect(fillField(field, 'Email')).rejects.toThrow('It is none of its options: Web, Phone call.');
    expect(model.value).toBe('web');
  });

  it('chooses several options of a list that takes several', async () => {
    const { model, field } = await bound(IonSelect, { label: 'Channels', multiple: true, modelValue: [] }, options);
    await fillField(field, ['Phone call', 'Web']);
    expect(model.value).toEqual(['phone', 'web']);
  });

  it('chooses in a segment and in a group of radios of a form', async () => {
    const area = await bound(IonSegment, { 'aria-label': 'Area', modelValue: 'in' }, () => [
      h(IonSegmentButton, { value: 'in' }, () => 'Inside'),
      h(IonSegmentButton, { value: 'out' }, () => 'Terrace'),
    ]);
    await fillField(area.field, 'Terrace');
    expect(area.model.value).toBe('out');
    const seat = await bound(IonRadioGroup, { 'aria-label': 'Seat', modelValue: 'bar' }, () => [h(IonRadio, { value: 'bar' }, () => 'Bar'), h(IonRadio, { value: 'room' }, () => 'Room')]);
    await fillField(seat.field, 'Room');
    expect(seat.model.value).toBe('room');
  });
});

describe('fillField: a yes or no', () => {
  it('ticks and unticks, from true or false', async () => {
    const sms = await bound(IonToggle, { modelValue: false }, () => 'By SMS');
    await fillField(sms.field, true);
    expect(sms.model.value).toBe(true);
    const email = await bound(IonCheckbox, { modelValue: true }, () => 'By email');
    await fillField(email.field, 'false');
    expect(email.model.value).toBe(false);
    await expect(fillField(email.field, 'maybe')).rejects.toThrow('Write true or false.');
  });
});

describe('fillField: a day or a time', () => {
  it('picks the day in the calendar of the field', async () => {
    const { model, heard, field } = await bound(DateField, { label: 'Date', testid: 'date' });
    await fillField(field, '2027-01-15');
    expect(model.value).toBe('2027-01-15');
    expect(heard.length).toBeGreaterThan(0);
    expect(document.querySelector('ion-datetime')).toBeNull();
  });

  it('picks the time in the clock of the field', async () => {
    const { model, field } = await bound(TimeField, { label: 'Time', testid: 'time' });
    await fillField(field, '21:00');
    expect(model.value).toBe('21:00');
  });

  /** A time field whose clock does nothing with a value, or closes and shows it `lateMs` later. */
  async function clock(lateMs?: number) {
    const open = ref(false);
    const shown = ref('');
    const taken = (event: CustomEvent<{ value: string }>) => {
      if (lateMs === undefined) return;
      open.value = false;
      setTimeout(() => (shown.value = event.detail.value), lateMs);
    };
    const { page } = await mountScreen(() =>
      h('div', { class: 'ep-picker-field' }, [
        h(IonInput, { label: 'Time', readonly: true, modelValue: shown.value, onClick: () => (open.value = true) }),
        h(IonPopover, { isOpen: open.value, class: 'ep-picker-field__popover--time', onWillDismiss: () => (open.value = false) }, () =>
          h('ion-datetime', { 'on:ionChange': taken }),
        ),
      ]),
    );
    return fieldsIn(page)[0] as Field;
  }

  it('says so when the clock does not take the time, and leaves nothing open', async () => {
    await expect(fillField(await clock(), '16:00')).rejects.toThrow('It did not take 16:00.');
    expect(document.querySelector('ion-datetime')).toBeNull();
  });

  it('waits for the field to show the time its clock took, a moment after it closes', async () => {
    const field = await clock(200);
    await fillField(field, '16:00');
    expect(field.value).toBe('16:00');
  });

  it('says how to write a day or a time that is written otherwise', async () => {
    const day = await bound(DateField, { label: 'Date', testid: 'date' });
    await expect(fillField(day.field, '15/01/2027')).rejects.toThrow('Write the day as YYYY-MM-DD.');
    const time = await bound(TimeField, { label: 'Time', testid: 'time' });
    await expect(fillField(time.field, '9pm')).rejects.toThrow('Write the time as HH:MM, in 24 hours.');
    expect([day.model.value, time.model.value]).toEqual(['', '']);
  });
});

describe('fillField: a list to search and choose', () => {
  const tables = [
    { id: 't1', label: 'Table 1 (Room)' },
    { id: 't2', label: 'Table 2 (Terrace)' },
    { id: 't12', label: 'Table 12 (Terrace)' },
  ];

  it('searches the words and chooses the option that is called so, or the only one found', async () => {
    const { model, field } = await bound(Combo, { label: 'Table', options: tables, debounce: 0, modelValue: null });
    await fillField(field, 'table 2 (terrace)');
    expect(model.value).toEqual(tables[1]);
    await fillField(field, '12');
    expect(model.value).toEqual(tables[2]);
  });

  it('says which options fit when several do, and that none does', async () => {
    const { model, field } = await bound(Combo, { label: 'Table', options: tables, debounce: 0, modelValue: null });
    await expect(fillField(field, 'terrace')).rejects.toThrow('Several options fit, say which: Table 2 (Terrace); Table 12 (Terrace).');
    await expect(fillField(field, 'Bar')).rejects.toThrow('No option fits that.');
    expect(model.value).toBeNull();
  });

  it('chooses as soon as the list has answered, with no fixed wait', async () => {
    const { model, field } = await bound(Combo, { label: 'Table', options: tables, debounce: 0, modelValue: null });
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    let done = false;
    void fillField(field, 'table 2 (terrace)').then(() => (done = true));
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
    expect(model.value).toEqual(tables[1]);
  });

  it('waits for the answer of a search on the server, and chooses among what it answered', async () => {
    const search = (text: string) =>
      new Promise<ComboOption[]>((resolve) => setTimeout(() => resolve(tables.filter(({ label }) => label.includes(text))), 200));
    const { model, field } = await bound(Combo, { label: 'Table', search, debounce: 150, modelValue: null });
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    let done = false;
    void fillField(field, '12').then(() => (done = true));
    await vi.advanceTimersByTimeAsync(300);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(150);
    expect(done).toBe(true);
    expect(model.value).toEqual(tables[2]);
  });
});

describe('fillField: what opens a window of its own', () => {
  type Overlay = HTMLElement & { animated?: boolean };

  it.each([
    ['the calendar of a day', DateField, { label: 'Date', testid: 'date' }, '2027-01-15', '2027-01-15'],
    ['the clock of a time', TimeField, { label: 'Time', testid: 'time' }, '21:00', '21:00'],
    ['the list of a search', Combo, { label: 'Table', options: [{ id: 't1', label: 'Table 1' }], debounce: 0, modelValue: null }, 'Table 1', { id: 't1', label: 'Table 1' }],
  ])('opens and closes %s at once, without its animation, which it gets back after', async (_, component, props, value, model) => {
    const filled = await bound(component as Component, props);
    const overlay = document.querySelector<Overlay>('ion-popover')!;
    const before = overlay.animated;
    const whileOpen: unknown[] = [];
    const observer = new MutationObserver(() => overlay.childElementCount && whileOpen.push(overlay.animated));
    observer.observe(overlay, { childList: true });
    await fillField(filled.field, value);
    observer.disconnect();
    expect(JSON.stringify(filled.model.value)).toBe(JSON.stringify(model));
    expect(whileOpen.length).toBeGreaterThan(0);
    expect(whileOpen.every((animated) => animated === false)).toBe(true);
    expect(overlay.childElementCount).toBe(0);
    expect(overlay.animated).toBe(before);
  });
});
