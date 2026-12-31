// The two tools with which the assistant works on the screen as a person does: `screen_read` reads it (after going to a
// route, or pressing what only opens), and `screen_fill` fills its fields by their numbers. Saving is the person's.
import { Combo, DateField, FormModal, TimeField } from '@erplora/ui/components';
import { IonButton, IonInput, IonItem, IonModal, IonSelect, IonSelectOption, IonTextarea, IonToggle } from '@ionic/vue';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { heardFrom, mountScreen, settle } from './__tests__/screen';
import { Drafts } from './drafts';
import { wait } from './layer';
import type { ScreenReading } from './reading';
import { screenTools } from './tools';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/overlay-elements')).ionicWithOverlayElements(importOriginal));

/** The app's router, at the reservations, with the pages as Ionic's outlet shows them: a screen it goes to for the
 *  first time comes in `showAfter` ms later, titled with its path; one it goes back to shows at once, below the page
 *  that leaves, which stays on top until it has slid away, `showAfter` ms later. */
async function reservations(showAfter = 0) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: defineComponent({ render: () => null }) }] });
  await router.push('/reservation/reservations');
  const pages = new Map<string, HTMLElement>();
  const pageAt = (path: string) => pages.get(path) ?? (path === '/reservation/reservations' ? document.querySelector<HTMLElement>('[data-testid="shown"]') : null);
  router.afterEach((to, from) => {
    if (to.path === from.path) return;
    const leaving = pageAt(from.path);
    let coming = pageAt(to.path);
    if (coming) coming.classList.remove('ion-page-hidden');
    else {
      coming = Object.assign(document.createElement('div'), { className: 'ion-page' });
      coming.append(Object.assign(document.createElement('ion-title'), { textContent: to.path }));
      pages.set(to.path, coming);
    }
    const page = coming;
    setTimeout(() => {
      if (!page.isConnected) document.querySelector('ion-router-outlet')?.append(page);
      leaving?.classList.add('ion-page-hidden');
    }, showAfter);
  });
  return router;
}

async function bookings(showAfter = 0, drafts = new Drafts()) {
  const router = await reservations(showAfter);
  const model = { open: ref(false), name: ref(''), code: ref('B-1'), channel: ref('web'), today: ref(true), day: ref('') };
  const { page } = await mountScreen(() => [
    h(IonButton, { 'aria-label': 'New booking', title: 'New booking', onClick: () => (model.open.value = true) }),
    h(IonToggle, { modelValue: model.today.value, 'onUpdate:modelValue': (v: boolean) => (model.today.value = v) }, () => 'Open today'),
    h(FormModal, { open: model.open.value, 'onUpdate:open': (v: boolean) => (model.open.value = v), title: 'New booking', submitLabel: 'Book', testid: 'booking' }, () => [
      h(IonInput, { label: 'Name', modelValue: model.name.value, 'onUpdate:modelValue': (v: string) => (model.name.value = v) }),
      h(IonInput, { label: 'Code', modelValue: model.code.value, readonly: true }),
      h(DateField, { label: 'Date', testid: 'date', modelValue: model.day.value, 'onUpdate:modelValue': (v: string) => (model.day.value = v) }),
      h(IonSelect, { label: 'Channel', modelValue: model.channel.value, 'onUpdate:modelValue': (v: string) => (model.channel.value = v) }, () => [
        h(IonSelectOption, { value: 'web' }, () => 'Web'),
        h(IonSelectOption, { value: 'phone' }, () => 'Phone call'),
      ]),
    ]),
  ]);
  const [read, fill] = screenTools(router, drafts);
  const run = <T>(tool: typeof read, args: Record<string, unknown> = {}) => heardFrom<T>(tool, args);
  return { router, page, model, read: (args?: Record<string, unknown>) => run<ScreenReading>(read, args), fill: (fields: unknown[]) => run<{ fields: unknown[] }>(fill, { fields }) };
}

const numberOf = (screen: ScreenReading, label: string): number => {
  const all = [...(screen.fields ?? []), ...(screen.forms ?? []).flatMap((form) => [...form.fields, ...form.buttons]), ...screen.buttons];
  const found = all.find((one) => one.label === label);
  if (!found) throw new Error(`no ${label}`);
  return found.n;
};

describe('screenTools', () => {
  it('offers the two tools, as the model is told them', () => {
    const tools = screenTools(createRouter({ history: createMemoryHistory(), routes: [] }));
    expect(tools.map(({ name, parameters }) => [name, parameters])).toEqual([
      ['screen_read', { type: 'object', properties: { route: { type: 'string' }, press: { type: 'integer' } }, additionalProperties: false }],
      [
        'screen_fill',
        {
          type: 'object',
          properties: {
            fields: {
              type: 'array',
              items: { type: 'object', properties: { field: { type: 'integer' }, value: {} }, required: ['field', 'value'], additionalProperties: false },
              minItems: 1,
              maxItems: 30,
            },
          },
          required: ['fields'],
          additionalProperties: false,
        },
      ],
    ]);
    expect(tools[0].description).toContain('a button that saves, sends, charges or deletes is never pressed');
    expect(tools[1].description).toBe('Fills fields of the last reading by their number and answers how each one was left. It never saves or sends: the person does, or you ask them.');
  });
});

describe('screen_read', () => {
  it('reads the screen open, at the route of the app', async () => {
    const { read } = await bookings();
    const screen = await read();
    expect([screen.route, screen.buttons.map(({ label }) => label), screen.fields?.map(({ label, person }) => [label, person])]).toEqual([
      '/reservation/reservations',
      ['New booking'],
      [['Open today', true]],
    ]);
  });

  it('goes to a route of the app through its router and reads it; never outside the app', async () => {
    const { read, router } = await bookings();
    expect((await read({ route: '/customer/customers' })).route).toBe('/customer/customers');
    expect(router.currentRoute.value.fullPath).toBe('/customer/customers');
    await expect(read({ route: 'https://example.com' })).rejects.toThrow('Give a route of this app');
  });

  it('reads the page of the route once it shows, also when it shows after the screen has gone quiet', async () => {
    const { read } = await bookings(400);
    expect((await read({ route: '/customer/customers' })).title).toBe('/customer/customers');
  });

  it('reads the page it goes back to, not the one leaving, which stays on top until it has slid away', async () => {
    const { read, router } = await bookings(400);
    await router.push('/customer/customers');
    await wait(500);
    expect((await read({ route: '/reservation/reservations' })).buttons.map(({ label }) => label)).toEqual(['New booking']);
  });

  it('reads the route already open again at once, with no wait for a page that will not come', async () => {
    const { read } = await bookings();
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    try {
      let done = false;
      void read({ route: '/reservation/reservations' }).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(500);
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('goes to another route and presses nothing when it is given a number too, which is of the reading before', async () => {
    const { read, router, model } = await bookings();
    const n = numberOf(await read(), 'New booking');
    for (const [route, press] of [
      ['/customer/customers', n],
      ['/inventory/products', n + 2],
    ] as const) {
      const screen = await read({ route, press });
      expect(screen.route).toBe(route);
      expect((screen as { note?: string }).note).toBe(
        'Nothing was pressed: `press` takes a number of the last reading, which is now this one. To press, call screen_read again with only `press` and a number of this reading.',
      );
    }
    expect([router.currentRoute.value.fullPath, model.open.value]).toEqual(['/inventory/products', false]);
  });

  it.each(['/reservation/reservations', '/reservation/reservations/'])('presses a number of the last reading when the route %s is the screen open', async (route) => {
    const { read, router, model } = await bookings();
    const window = await read({ route, press: numberOf(await read(), 'New booking') });
    expect([window.window, window.title, (window as { note?: string }).note, model.open.value]).toEqual([true, 'New booking', undefined, true]);
    expect(router.currentRoute.value.fullPath).toBe('/reservation/reservations');
  });

  it('refuses, with the route of the screen open, a number that is not of the last reading', async () => {
    const { read, model } = await bookings();
    const first = await read();
    await read();
    await expect(read({ route: '/reservation/reservations', press: numberOf(first, 'New booking') })).rejects.toThrow(
      'That number is not of the last reading: read the screen again and use its numbers.',
    );
    await expect(read({ route: '/reservation/reservations', press: 999 })).rejects.toThrow('That number is not of the last reading');
    expect(model.open.value).toBe(false);
  });

  it('presses what opens and reads the window it opened', async () => {
    const { read } = await bookings();
    const window = await read({ press: numberOf(await read(), 'New booking') });
    expect([window.window, window.title, window.forms?.[0].fields.map(({ label }) => label)]).toEqual([true, 'New booking', ['Name', 'Code', 'Date', 'Channel']]);
  });

  it('never presses what saves: the person does', async () => {
    const { read } = await bookings();
    const window = await read({ press: numberOf(await read(), 'New booking') });
    await expect(read({ press: numberOf(window, 'Book') })).rejects.toThrow('Only the person presses «Book»: ask them to.');
  });

  it('refuses a number of an earlier reading, or one no reading gave', async () => {
    const { read } = await bookings();
    const first = await read();
    await read();
    await expect(read({ press: numberOf(first, 'New booking') })).rejects.toThrow('That number is not of the last reading: read the screen again and use its numbers.');
    await expect(read({ press: 999 })).rejects.toThrow('That number is not of the last reading');
  });
});

describe('screen_read in a window opened from a form', () => {
  /** «New appointment» with «Assign customer», which opens the search of customers, a window of its own outside the form,
   *  as Ionic moves it; `searching` opens that window from the start, as the person would. */
  async function appointment(searching = false) {
    const router = await reservations();
    const model = { search: ref(searching), customer: ref('') };
    const chosen = () => {
      model.customer.value = 'Marta Ruiz';
      model.search.value = false;
    };
    await mountScreen(() => [
      h(FormModal, { open: true, title: 'New appointment', submitLabel: 'Add', testid: 'appointment' }, () => [
        h(IonButton, { 'aria-haspopup': 'dialog', onClick: () => (model.search.value = true) }, () => model.customer.value || 'Assign customer'),
        h(IonInput, { label: 'Notes' }),
      ]),
      h(IonModal, { isOpen: model.search.value }, () => [h('ion-title', 'Choose customer'), h(IonItem, { button: true, onClick: chosen }, () => 'Marta Ruiz')]),
    ]);
    const [read] = screenTools(router);
    return { model, read: (args: Record<string, unknown> = {}) => heardFrom<ScreenReading>(read, args) };
  }

  it('presses what opens a window from the form and chooses in it, which leaves the choice in the form for its Save', async () => {
    const { model, read } = await appointment();
    const search = await read({ press: numberOf(await read(), 'Assign customer') });
    expect([search.title, search.buttons.map(({ label, person }) => [label, person])]).toEqual(['Choose customer', [['Marta Ruiz', undefined]]]);
    const back = await read({ press: numberOf(search, 'Marta Ruiz') });
    expect([back.title, model.customer.value, numberOf(back, 'Marta Ruiz') > 0]).toEqual(['New appointment', 'Marta Ruiz', true]);
  });

  it('leaves the choice to the person in a window it did not open', async () => {
    const { model, read } = await appointment(true);
    const search = await read();
    expect(search.buttons.map(({ label, person }) => [label, person])).toEqual([['Marta Ruiz', true]]);
    await expect(read({ press: numberOf(search, 'Marta Ruiz') })).rejects.toThrow('Only the person presses «Marta Ruiz»');
    expect(model.customer.value).toBe('');
  });
});

describe('screen_fill', () => {
  async function opened() {
    const tools = await bookings();
    const window = await tools.read({ press: numberOf(await tools.read(), 'New booking') });
    return { ...tools, window };
  }

  it('fills several fields at once, the page hears each, and says how each one was left', async () => {
    const { fill, window, model } = await opened();
    const answer = await fill([
      { field: numberOf(window, 'Name'), value: 'Marta Ruiz' },
      { field: numberOf(window, 'Channel'), value: 'phone call' },
      { field: numberOf(window, 'Code'), value: 'X' },
      { field: numberOf(window, 'Book'), value: 'x' },
      { field: 999, value: 'x' },
      { field: numberOf(window, 'Channel'), value: 'Email' },
    ]);
    expect(answer.fields).toEqual([
      { field: numberOf(window, 'Name'), label: 'Name', status: 'set', value: 'Marta Ruiz' },
      { field: numberOf(window, 'Channel'), label: 'Channel', status: 'set', value: 'Phone call' },
      { field: numberOf(window, 'Code'), label: 'Code', status: 'read_only', value: 'B-1' },
      { field: numberOf(window, 'Book'), status: 'missing' },
      { field: 999, status: 'missing' },
      { field: numberOf(window, 'Channel'), label: 'Channel', status: 'invalid', value: 'Phone call', reason: 'It is none of its options: Web, Phone call.' },
    ]);
    expect([model.name.value, model.channel.value, model.code.value]).toEqual(['Marta Ruiz', 'phone', 'B-1']);
  });

  it('writes a date said with its day of the week, as the model reads it, as the date alone', async () => {
    const { fill, window, model } = await opened();
    await fill([{ field: numberOf(window, 'Name'), value: '2027-01-08 (Fri)' }]);
    expect(model.name.value).toBe('2027-01-08');
  });

  it('keeps the text it wrote in a box, which a write that sends it empties; not a choice it made', async () => {
    const drafts = new Drafts();
    const tools = await bookings(0, drafts);
    const window = await tools.read({ press: numberOf(await tools.read(), 'New booking') });
    await tools.fill([
      { field: numberOf(window, 'Name'), value: 'Marta Ruiz' },
      { field: numberOf(window, 'Channel'), value: 'Phone call' },
    ]);
    drafts.sent({ name: 'Marta Ruiz', channel: 'Phone call' });
    expect([tools.model.name.value, tools.model.channel.value]).toEqual(['', 'phone']);
  });

  it('does not overwrite what the person changed since the last reading', async () => {
    const { fill, window, model } = await opened();
    model.name.value = 'Luis';
    await settle();
    const answer = await fill([{ field: numberOf(window, 'Name'), value: 'Marta Ruiz' }]);
    expect(answer.fields).toEqual([{ field: numberOf(window, 'Name'), label: 'Name', status: 'changed', value: 'Luis' }]);
    expect(model.name.value).toBe('Luis');
  });

  it('leaves to the person a switch that acts at once, saying where it is', async () => {
    const { fill, read, model } = await bookings();
    const screen = await read();
    const answer = await fill([{ field: numberOf(screen, 'Open today'), value: false }]);
    expect(answer.fields).toEqual([{ field: numberOf(screen, 'Open today'), label: 'Open today', status: 'person', where: '«Open today», on /reservation/reservations' }]);
    expect(model.today.value).toBe(true);
  });

  it('refuses the numbers of a screen that changed, and fills nothing before a reading', async () => {
    const { fill, read } = await bookings();
    await expect(fill([{ field: 1, value: 'x' }])).rejects.toThrow('Read the screen first with screen_read.');
    const window = await read({ press: numberOf(await read(), 'New booking') });
    document.querySelector<HTMLElement>('[data-testid="booking-close"]')!.click();
    await settle();
    await expect(fill([{ field: numberOf(window, 'Name'), value: 'x' }])).rejects.toThrow('The screen changed since the last reading: read it again with screen_read and use its numbers.');
  });

  it('gives the focus back to the box outside the screen where the person was writing, also after a calendar takes it', async () => {
    const { fill, window, model } = await opened();
    // The assistant's panel, beside the window, frees it from the window's focus trap while it is open.
    document.querySelector('ion-modal')!.classList.add('ion-disable-focus-trap');
    const box = document.body.appendChild(document.createElement('textarea'));
    box.focus();
    const answer = await fill([
      { field: numberOf(window, 'Name'), value: 'Marta Ruiz' },
      { field: numberOf(window, 'Date'), value: '2027-01-15' },
    ]);
    expect(answer.fields).toEqual([expect.objectContaining({ status: 'set' }), expect.objectContaining({ label: 'Date', status: 'set', value: '2027-01-15' })]);
    expect(model.day.value).toBe('2027-01-15');
    expect(document.activeElement === box).toBe(true);
    box.remove();
  });
});

describe('screen_fill and the on-screen keyboard', () => {
  // A field of the screen left with the focus opens a tablet's keyboard over the form the person has to check.
  const tables = [
    { id: 't1', label: 'Table 1 (Room)' },
    { id: 't2', label: 'Table 2 (Terrace)' },
  ];

  async function booking() {
    const router = await reservations();
    const open = ref(false);
    const values = ref<Record<string, unknown>>({ name: '', notes: '', party: '', table: null, day: '', time: '' });
    const bound = (key: string): Record<string, unknown> => ({ modelValue: values.value[key], 'onUpdate:modelValue': (v: unknown) => (values.value = { ...values.value, [key]: v }) });
    await mountScreen(() => [
      h(IonButton, { 'aria-label': 'New booking', title: 'New booking', onClick: () => (open.value = true) }),
      h(FormModal, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), title: 'New booking', submitLabel: 'Book', testid: 'booking' }, () => [
        h(IonInput, { label: 'Name', ...bound('name') }),
        h(IonTextarea, { label: 'Notes', ...bound('notes') }),
        h(IonInput, { label: 'Party', type: 'number', inputmode: 'decimal', ...bound('party') }),
        h(Combo, { label: 'Table', options: tables, debounce: 0, ...bound('table') }),
        h(DateField, { label: 'Date', testid: 'date', ...bound('day') }),
        h(TimeField, { label: 'Time', testid: 'time', ...bound('time') }),
      ]),
    ]);
    const [read, fill] = screenTools(router);
    const run = <T>(tool: typeof read, args: Record<string, unknown> = {}) => heardFrom<T>(tool, args);
    const window = await run<ScreenReading>(read, { press: numberOf(await run<ScreenReading>(read), 'New booking') });
    return { values, window, fill: (fields: unknown[]) => run<{ fields: { status: string }[] }>(fill, { fields }) };
  }

  const typing = (): boolean => !!document.activeElement?.matches('input, textarea');

  it.each([
    ['a text', 'Name', 'Marta Ruiz', 'name', 'Marta Ruiz'],
    ['a long text', 'Notes', 'By the window', 'notes', 'By the window'],
    ['a number', 'Party', 4, 'party', '4'],
    ['a list to search and choose', 'Table', 'Table 2', 'table', tables[1]],
    ['a day', 'Date', '2027-01-15', 'day', '2027-01-15'],
    ['a time', 'Time', '21:00', 'time', '21:00'],
  ])('leaves no field with the focus after filling %s, also when the form had put it in its first field', async (_, label, value, key, model) => {
    const { fill, window, values } = await booking();
    const first = document.querySelector<HTMLInputElement>('ion-modal input')!;
    first.focus();
    expect(document.activeElement).toBe(first);
    const answer = await fill([{ field: numberOf(window, label), value }]);
    expect(answer.fields).toEqual([expect.objectContaining({ status: 'set' })]);
    expect(JSON.stringify(values.value[key])).toBe(JSON.stringify(model));
    expect(typing()).toBe(false);
    expect(document.querySelector('ion-modal')!.contains(document.activeElement)).toBe(false);
  });

  it('keeps the keyboard down while it fills: a box that takes the focus meanwhile asks for none, and each gets its own back', async () => {
    const { fill, window } = await booking();
    const modes = () => [...document.querySelectorAll('ion-modal input, ion-modal textarea')].map((box) => box.getAttribute('inputmode'));
    const before = modes();
    const asked: (string | null)[] = [];
    const heard = ({ target }: FocusEvent) => target instanceof Element && target.matches('input, textarea') && asked.push(target.getAttribute('inputmode'));
    document.addEventListener('focusin', heard);
    try {
      const answer = await fill([
        { field: numberOf(window, 'Table'), value: 'Table 2' },
        { field: numberOf(window, 'Date'), value: '2027-01-15' },
      ]);
      expect(answer.fields).toEqual([expect.objectContaining({ status: 'set' }), expect.objectContaining({ status: 'set' })]);
    } finally {
      document.removeEventListener('focusin', heard);
    }
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((mode) => mode === 'none')).toBe(true);
    expect(before).toContain('decimal');
    expect(modes()).toEqual(before);
  });
});
