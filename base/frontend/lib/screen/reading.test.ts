// The screen as the model hears it: its title, its forms with their fields and buttons, its rows and what else it
// says, each control with a number of this reading; compact, with nothing hidden and no noise of the app's bar.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonButtons, IonHeader, IonInput, IonTitle, IonToolbar } from '@ionic/vue';
import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { mountScreen } from './__tests__/screen';
import { topLayer } from './layer';
import { MAX_READING, readScreen } from './reading';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/overlay-elements')).ionicWithOverlayElements(importOriginal));

const iconOnly = (label: string) => h(IonButton, { 'aria-label': label, title: label });

/** The app's bar of a page: the shell's buttons and the page's own actions. */
const topbar = (...actions: ReturnType<typeof h>[]) =>
  h(IonHeader, { class: 'app-topbar' }, () =>
    h(IonToolbar, () => [
      h(IonButtons, { slot: 'start' }, () => [iconOnly('Show menu')]),
      h(IonTitle, () => 'Bookings'),
      h(IonButtons, { slot: 'end' }, () => [...actions, iconOnly('Help'), iconOnly('Notices')]),
    ]),
  );

const row = (cells: string[], clickable = true) =>
  h('tr', { class: ['data-table__row', clickable && 'data-table__row--clickable'] }, cells.map((cell) => h('td', cell)));

const read = (from = 1) => readScreen(topLayer()!, { route: '/reservation/reservations', from });

describe('readScreen: a page', () => {
  it('says its title, fields, buttons, rows and words, each control numbered, without the bar of the app', async () => {
    await mountScreen(() => [
      topbar(iconOnly('New flow'), iconOnly('Copy link')),
      h('ion-content', [
        h(IonInput, { label: 'Search bookings', modelValue: '' }),
        iconOnly('New booking'),
        h(IonButton, () => 'Export'),
        h('p', 'Friday 15 January'),
        h('table', [h('tbody', [row(['Marta Ruiz', '21:00', '4']), row(['Luis Gil', '22:00', '2'], false)])]),
        h('p', ['2 bookings']),
      ]),
    ]);
    expect(read().screen).toEqual({
      route: '/reservation/reservations',
      title: 'Bookings',
      fields: [{ n: 1, label: 'Search bookings', kind: 'text', value: '' }],
      buttons: [
        { n: 2, label: 'New flow' },
        { n: 3, label: 'New booking' },
        { n: 4, label: 'Export', person: true },
      ],
      rows: [
        { n: 5, text: 'Marta Ruiz | 21:00 | 4' },
        { n: 6, text: 'Luis Gil | 22:00 | 2' },
      ],
      text: 'Friday 15 January 2 bookings',
    });
  });

  it('numbers on from where the last reading ended, so a number of an earlier one never names another control', async () => {
    await mountScreen(() => [h(IonInput, { label: 'Name', modelValue: '' }), iconOnly('New booking')]);
    const first = read(1);
    const second = read(first.next);
    expect([first.next, second.screen.fields?.[0].n, second.screen.buttons[0].n, second.next]).toEqual([3, 3, 4, 5]);
    expect([...second.numbered.keys()]).toEqual([3, 4]);
    expect(second.numbered.get(3)?.value).toBe('');
  });

  it('says the notices on the screen', async () => {
    await mountScreen(() => [h(InlineFeedback, { tone: 'danger' }, () => 'The day is closed.'), h('p', 'Calendar')]);
    expect(read().screen).toMatchObject({ notices: ['The day is closed.'], text: 'Calendar' });
  });
});

describe('readScreen: a window', () => {
  it('reads only the window over the page: its title, its form with its fields and Save, and what closes it', async () => {
    await mountScreen(() => [
      h(IonInput, { label: 'Search bookings', modelValue: '' }),
      h(FormModal, { open: true, title: 'New booking', submitLabel: 'Book', testid: 'booking' }, () => [
        h(IonInput, { label: 'Name *', modelValue: 'Marta', required: true }),
        h(IonInput, { label: 'Phone', type: 'tel', modelValue: '' }),
      ]),
    ]);
    expect(read().screen).toEqual({
      route: '/reservation/reservations',
      title: 'New booking',
      window: true,
      forms: [
        {
          fields: [
            { n: 1, label: 'Name', kind: 'text', value: 'Marta', required: true },
            { n: 2, label: 'Phone', kind: 'phone', value: '' },
          ],
          buttons: [
            { n: 4, label: 'Cancel' },
            { n: 5, label: 'Book', person: true },
          ],
        },
      ],
      buttons: [{ n: 3, label: 'Close' }],
    });
  });
});

describe('readScreen: size', () => {
  it('fits a large screen in the limit: the rows it can, and how many there are', async () => {
    const options = Array.from({ length: 300 }, (_, i) => h('ion-select-option', { value: i }, `A long option number ${i}`));
    await mountScreen(() => [
      h('form', Array.from({ length: 60 }, (_, i) => h(IonInput, { label: `A field with a rather long label number ${i}`, modelValue: 'x'.repeat(80) }))),
      h('form', [h('ion-select', { label: 'Product' }, options)]),
      ...Array.from({ length: 120 }, (_, i) => iconOnly(`View the record number ${i}`)),
      h('table', [h('tbody', Array.from({ length: 400 }, (_, i) => row([`Guest ${i} with a long name`, 'y'.repeat(300)])))]),
      h('p', 'z '.repeat(5000)),
    ]);
    const { screen } = read();
    expect(JSON.stringify(screen).length).toBeLessThanOrEqual(MAX_READING);
    expect(screen.rows_total).toBe(400);
    expect(screen.forms?.[0].fields).toHaveLength(60);
  });
});
