// How each field of a screen is told: what a person reads as its label, its kind, its value, whether it is required,
// its options and the error painted under it; which controls the person changes alone; and what is never told.
import { DateField, TimeField } from '@erplora/ui/components';
import { IonCheckbox, IonInput, IonRadio, IonRadioGroup, IonSegment, IonSegmentButton, IonSelect, IonSelectOption, IonTextarea, IonToggle } from '@ionic/vue';
import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { mountScreen } from './__tests__/screen';
import { describeField, fieldsIn } from './fields';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/overlay-elements')).ionicWithOverlayElements(importOriginal));

const told = (page: HTMLElement) => fieldsIn(page).map(describeField);

/** A form with its own Save, as FormModal's and a settings page's. */
const form = (...children: ReturnType<typeof h>[]) => h('form', [...children, h('button', { type: 'submit' }, 'Save')]);

describe('describeField', () => {
  it('tells a text field by its label, kind, value, whether it is required and the error painted under it', async () => {
    const { page } = await mountScreen(() =>
      form(
        h(IonInput, { label: 'Name *', modelValue: 'Marta', required: true }),
        h(IonInput, { label: 'Phone', type: 'tel', modelValue: '', errorText: 'Write a phone.', class: 'ion-invalid ion-touched' }),
        h(IonInput, { label: 'Guests', type: 'number', modelValue: 4 }),
        h(IonInput, { label: 'Deposit', inputmode: 'decimal', modelValue: '12,50' }),
        h(IonInput, { label: 'Email', type: 'email', modelValue: 'a@b.es', errorText: 'Not shown while untouched.' }),
        h(IonTextarea, { label: 'Notes', modelValue: 'By the window' }),
      ),
    );
    expect(told(page)).toEqual([
      { label: 'Name', kind: 'text', value: 'Marta', required: true },
      { label: 'Phone', kind: 'phone', value: '', error: 'Write a phone.' },
      { label: 'Guests', kind: 'number', value: '4' },
      { label: 'Deposit', kind: 'number', value: '12,50' },
      { label: 'Email', kind: 'email', value: 'a@b.es' },
      { label: 'Notes', kind: 'long_text', value: 'By the window' },
    ]);
  });

  it('tells a choice by the option chosen, as the person reads it, and its options', async () => {
    const options = () => [h(IonSelectOption, { value: 'web' }, () => 'Web'), h(IonSelectOption, { value: 'phone' }, () => 'Phone call')];
    const { page } = await mountScreen(() =>
      form(
        h(IonSelect, { label: 'Channel', modelValue: 'phone' }, options),
        h(IonSelect, { label: 'Channels', multiple: true, modelValue: ['web', 'phone'] }, options),
        h(IonRadioGroup, { 'aria-label': 'Seat', modelValue: 'bar' }, () => [h(IonRadio, { value: 'bar' }, () => 'Bar'), h(IonRadio, { value: 'room' }, () => 'Room')]),
        h(IonSegment, { 'aria-label': 'Area', modelValue: 'out' }, () => [
          h(IonSegmentButton, { value: 'in' }, () => 'Inside'),
          h(IonSegmentButton, { value: 'out' }, () => 'Terrace'),
        ]),
        h('div', [h('span', 'Booked through'), h(IonSegment, { modelValue: 'web' }, () => [h(IonSegmentButton, { value: 'web' }, () => 'Web')])]),
      ),
    );
    expect(told(page)).toEqual([
      { label: 'Channel', kind: 'choice', value: 'Phone call', options: ['Web', 'Phone call'] },
      { label: 'Channels', kind: 'choices', value: ['Web', 'Phone call'], options: ['Web', 'Phone call'] },
      { label: 'Seat', kind: 'choice', value: 'Bar', options: ['Bar', 'Room'] },
      { label: 'Area', kind: 'choice', value: 'Terrace', options: ['Inside', 'Terrace'] },
      { label: 'Booked through', kind: 'choice', value: 'Web', options: ['Web'] },
    ]);
  });

  it('tells a yes or no by its words, and the group its words belong to', async () => {
    const { page } = await mountScreen(() =>
      form(h('fieldset', [h('legend', 'Reminders'), h(IonToggle, { modelValue: true }, () => 'By SMS'), h(IonCheckbox, { modelValue: false }, () => 'By email')])),
    );
    expect(told(page)).toEqual([
      { label: 'Reminders: By SMS', kind: 'yes_no', value: true },
      { label: 'Reminders: By email', kind: 'yes_no', value: false },
    ]);
  });

  it('tells the day and the time fields of the library apart, with the value they show', async () => {
    const { page } = await mountScreen(() =>
      form(h(DateField, { label: 'Date', testid: 'date', modelValue: '2027-01-15', required: true }), h(TimeField, { label: 'Time', testid: 'time', modelValue: '21:00' })),
    );
    expect(told(page)).toEqual([
      { label: 'Date', kind: 'date', value: '01/15/2027', required: true },
      { label: 'Time', kind: 'time', value: expect.stringMatching(/^9:00\sPM$/) },
    ]);
  });

  it('marks what the person changes alone: a read-only field, and a control that acts as soon as it changes outside a form with its own Save', async () => {
    const { page } = await mountScreen(() => [
      form(h(IonInput, { label: 'Code', modelValue: 'A1', readonly: true }), h(IonInput, { label: 'Locked', modelValue: 'x', disabled: true })),
      h(IonToggle, { modelValue: true }, () => 'Open today'),
      h('form', [h(IonSegment, { 'aria-label': 'Status', modelValue: 'open' }, () => [h(IonSegmentButton, { value: 'open' }, () => 'Open')])]),
      h(IonInput, { label: 'Search', modelValue: '' }),
    ]);
    expect(told(page)).toEqual([
      { label: 'Code', kind: 'text', value: 'A1', read_only: true },
      { label: 'Locked', kind: 'text', value: 'x', read_only: true },
      { label: 'Open today', kind: 'yes_no', value: true, person: true },
      { label: 'Status', kind: 'choice', value: 'Open', options: ['Open'], person: true },
      { label: 'Search', kind: 'text', value: '' },
    ]);
  });
});

describe('fieldsIn', () => {
  it('never takes a password, a field hidden, the tabs of the app nor the page Ionic keeps hidden', async () => {
    const { page } = await mountScreen(() => [
      h(IonSegment, { class: 'tabbar', 'aria-label': 'Sections', modelValue: 'day' }, () => [h(IonSegmentButton, { value: 'day' }, () => 'Day')]),
      h(IonSegment, { class: 'view-tabs', 'aria-label': 'View', modelValue: 'list' }, () => [h(IonSegmentButton, { value: 'list' }, () => 'List')]),
      form(
        h(IonInput, { label: 'Password', type: 'password', modelValue: 'secret' }),
        h(IonInput, { label: 'Hidden', modelValue: 'x', style: 'display: none' }),
        h('input', { type: 'password', 'aria-label': 'PIN' }),
        h('input', { type: 'hidden', name: 'token' }),
        h('input', { 'aria-label': 'Plain', value: 'native' }),
      ),
    ]);
    expect(told(page).map(({ label }) => label)).toEqual(['Plain']);
  });

  it('takes a native field once, not again inside an Ionic one', async () => {
    const { page } = await mountScreen(() => h('form', [h(IonInput, { label: 'Name', modelValue: 'Ana' })]));
    expect(fieldsIn(page)).toHaveLength(1);
  });
});
