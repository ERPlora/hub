// Online booking → the preview of the public booking page (WORKBOOK «Vista previa de la reserva», development
// only): the customer's flow with the same public operations the page of base will call — pick services, a
// professional or «No preference», a day and a free time, leave name and mobile, book; then see the booking
// and cancel it with the personal link. Refusals are said where they happen, under their field.
import { DateField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import type { BookedOut, PageOut, PublicBookingOut, PublicServiceOut, PublicSlotsOut } from '../operations';
import { business, click, ionChecked, ionValue, type MountOptions, mountOnlineBooking, page, POLISH, settle } from '../__tests__/mount-online-booking';
import PreviewPage from './PreviewPage.vue';

const PAGE: PageOut = {
  business_name: 'Salón Lucía',
  privacy_policy_url: 'https://erplora.com/legal/privacy/',
  title: 'Salón Lucía',
  welcome_message: 'Book your next visit',
  primary_color: '#6366f1',
  logo_url: '',
  require_email: false,
  allow_staff_selection: true,
  allow_notes: true,
  cancellation_policy: 'Cancel 24 h ahead.',
  min_booking_notice: 60,
  max_advance_booking: 90,
  allow_customer_cancellation: true,
  cancellation_notice_hours: 24,
  timezone: 'Europe/Madrid',
};
const ANA = { id: 'm1', name: 'Ana López' };
const BEA = { id: 'm2', name: 'Bea Ruiz' };
const SERVICES: PublicServiceOut[] = [
  { id: 'v1', name: 'Haircut', description: '', category: 'Hair', price: 2000, pricing_type: 'fixed', duration_minutes: 30, professionals: [ANA, BEA] },
  { id: 'v2', name: 'Colour', description: '', category: 'Hair', price: null, pricing_type: null, duration_minutes: null, professionals: [BEA] },
];
/** One service of each pricing that is not a fixed price, all of 65.00 and two hours. */
const PRICED: PublicServiceOut[] = (['from', 'hourly', 'variable', 'free'] as const).map((pricing_type) => ({
  ...SERVICES[0],
  id: pricing_type,
  price: pricing_type === 'free' ? 0 : 6500,
  pricing_type,
  duration_minutes: 120,
}));
const SLOTS: PublicSlotsOut = {
  date: '2030-03-05',
  timezone: 'Europe/Madrid',
  duration_minutes: 30,
  slots: [
    { start: '2030-03-05T10:00:00+01:00', end: '2030-03-05T10:30:00+01:00', professionals: [ANA, BEA] },
    { start: '2030-03-05T10:30:00+01:00', end: '2030-03-05T11:00:00+01:00', professionals: [BEA] },
  ],
};
const BOOKED: BookedOut = {
  number: 'APT-20300304-0001',
  status: 'confirmed',
  start: '2030-03-05T10:00:00+01:00',
  end: '2030-03-05T10:30:00+01:00',
  timezone: 'Europe/Madrid',
  service_names: 'Haircut',
  staff_name: 'Ana López',
  message: 'Your booking is confirmed. See you soon!',
  token: 't'.repeat(43),
};
const SEEN: PublicBookingOut = {
  business_name: PAGE.business_name,
  logo_url: PAGE.logo_url,
  number: BOOKED.number,
  status: 'confirmed',
  start: BOOKED.start,
  end: BOOKED.end,
  timezone: 'Europe/Madrid',
  service_names: 'Haircut',
  staff_name: 'Ana López',
  can_cancel: true,
  cancel_until: '2030-03-04T10:00:00+01:00',
  cancellation_policy: 'Cancel 24 h ahead.',
};

const ROUTES = {
  '/api/online_booking/public/page': [200, PAGE],
  '/api/online_booking/public/services': [200, page(SERVICES, 2, 100)],
  '/api/online_booking/public/slots': [200, SLOTS],
  '/api/online_booking/public/book': [200, BOOKED],
  '/api/online_booking/public/booking': [200, SEEN],
  '/api/online_booking/public/cancel': [200, { ...SEEN, status: 'cancelled', can_cancel: false, cancel_until: null }],
} as Record<string, [number, unknown]>;

async function setup(options: MountOptions = {}, routes: NonNullable<MountOptions['answers']> = ROUTES) {
  const m = await mountOnlineBooking(PreviewPage, { path: '/online_booking/preview', answers: routes, ...options });
  await settle();
  const el = (testid: string) => m.inDoc(`ob-preview-${testid}`) as HTMLElement & { value?: unknown; errorText?: unknown };
  /** Whether the red notice of a refused booking is on screen. */
  const notice = () => el('form-error') !== null;
  /** A field's message (Ionic's default for none is no string) and its red mark. */
  const says = (testid: string): string => {
    const text = el(testid)?.errorText;
    return typeof text === 'string' ? text : '';
  };
  const marked = (testid: string) => !!el(testid)?.classList.contains('ion-invalid');
  /** The business answers (`base.business.get`): the prices are in its currency (BASE-F50). */
  async function businessIn(fields = {}) {
    await m.live();
    await m.result('base.business.get', business(fields));
  }
  return { ...m, el, businessIn, notice, says, marked };
}

async function chooseUpToATime(s: Awaited<ReturnType<typeof setup>>) {
  await ionChecked(s.el('service-v1'), true);
  await pick(s.el('day'), '2030-03-05');
  await settle();
  await click(s.el('time-10:00'));
}

/** Chooses up to a time, types each of `typed` (name, mobile…, by its testid) and presses «Book». */
async function bookWith(s: Awaited<ReturnType<typeof setup>>, typed: Record<string, string>) {
  await chooseUpToATime(s);
  for (const [testid, value] of Object.entries(typed)) await ionValue(s.el(testid), value, 'ionInput');
  await click(s.el('book'));
  await settle();
}

describe('PreviewPage', () => {
  it('a price of four figures groups its thousands, in both languages (hub#632)', async () => {
    const dear = { ...ROUTES, '/api/online_booking/public/services': [200, page([{ ...SERVICES[0], price: 123456 }], 1, 100)] } as typeof ROUTES;
    const es = await setup({ locale: 'es' }, dear);
    await es.businessIn();
    expect(es.el('service-v1')?.textContent).toContain('1.234,56\u00a0€ · 30');
    es.wrapper.unmount();

    const en = await setup({}, dear);
    await en.businessIn();
    expect(en.el('service-v1')?.textContent).toContain('€1,234.56 · 30 min');
  });

  it('a price is in the business’s currency: złoty in a business in Poland, a dash until it answers (hub#577, hub#947)', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.el('service-v1')?.textContent).toMatch(/\s— · 30 min/);
    await s.businessIn(POLISH);
    expect(s.el('service-v1')?.textContent).toContain('20,00\u00a0zł · 30 min');
    expect(s.find('ob-preview').text()).not.toContain('€');
  });

  it('a service not at a fixed price says how it is priced, as the till does, in both languages (hub#2626)', async () => {
    const priced = { ...ROUTES, '/api/online_booking/public/services': [200, page(PRICED, 4, 100)] } as typeof ROUTES;
    const es = await setup({ locale: 'es' }, priced);
    await es.businessIn();
    const spanish = (id: string) => es.el(`service-${id}`)?.textContent?.replace(/\u00a0/g, ' ');
    expect(spanish('from')).toContain('Desde 65,00 € · 120 min');
    expect(spanish('hourly')).toContain('65,00 € / hora · 120 min');
    expect(spanish('variable')).toContain('Variable · 65,00 € · 120 min');
    expect(spanish('free')).toContain('Gratis · 120 min');
    es.wrapper.unmount();

    const en = await setup({}, priced);
    await en.businessIn();
    expect(en.el('service-from')?.textContent).toContain('From €65.00 · 120 min');
    expect(en.el('service-hourly')?.textContent).toContain('€65.00 / hour · 120 min');
    expect(en.el('service-variable')?.textContent).toContain('Variable · €65.00 · 120 min');
    expect(en.el('service-free')?.textContent).toContain('Free · 120 min');
  });

  it('opens with the page’s texts and the services booked online', async () => {
    const s = await setup();
    await s.businessIn();
    expect(s.el('title')?.textContent).toContain('Salón Lucía');
    expect(s.find('ob-preview').text()).toContain('Book your next visit');
    expect(s.el('service-v1')?.textContent).toContain('Haircut');
    expect(s.el('service-v1')?.textContent).toContain('€20.00 · 30 min');
    expect(s.el('service-v2')?.textContent).not.toContain('€');
    expect(s.sent().map((call) => call.path)).toEqual(['/api/online_booking/public/page', '/api/online_booking/public/services']);
  });

  it('with no service booked online, says so and where to switch them on, in English and in Spanish', async () => {
    const empty = { ...ROUTES, '/api/online_booking/public/services': [200, page([], 0, 100)] } as Record<string, [number, unknown]>;
    const s = await setup({}, empty);
    expect(s.el('no-services')?.textContent).toContain('No service is booked online yet: switch them on in Settings.');
    const es = await setup({ locale: 'es' }, empty);
    expect(es.el('no-services')?.textContent).toContain('Aún no hay servicios que se reserven online: actívalos en Ajustes.');
  });

  it('asks the free times of the services, the day and the professional, and offers who does them all', async () => {
    const s = await setup();
    await ionChecked(s.el('service-v1'), true);
    await ionChecked(s.el('service-v2'), true);
    expect([...(s.el('staff')?.querySelectorAll('ion-select-option') ?? [])].map((o) => o.textContent?.trim())).toEqual([
      'No preference',
      'Bea Ruiz',
    ]);
    await ionValue(s.el('staff'), 'm2', 'ionChange');
    await pick(s.el('day'), '2030-03-05');
    await settle();
    const asked = new URL(s.net.api.at(-1)!.url, 'http://a.localhost');
    expect(asked.pathname).toBe('/api/online_booking/public/slots');
    expect([asked.searchParams.getAll('service_ids'), asked.searchParams.get('date'), asked.searchParams.get('staff_id')]).toEqual([
      ['v1', 'v2'],
      '2030-03-05',
      'm2',
    ]);
    expect(s.el('time-10:00')?.textContent).toContain('10:00 AM');
    expect(s.el('time-10:30')).not.toBeNull();
  });

  it('the day is the app’s own calendar, shown in the page’s language; cleared, its free times go', async () => {
    const s = await setup();
    await chooseUpToATime(s);
    const day = s.el('day') as HTMLElement & { value?: string; readonly?: boolean };
    expect([picked(day), day.value, day.readonly]).toEqual(['2030-03-05', '03/05/2030', true]);
    expect(s.wrapper.getComponent(DateField).props('required')).toBeFalsy();
    await pick(day, '');
    expect([s.el('time-10:00'), (s.el('book') as (HTMLElement & { disabled?: boolean }) | null)?.disabled]).toEqual([null, false]);
  });

  it('«Book» stays on: pressed too soon it books nothing and says what is missing, each until it is given', async () => {
    const s = await setup({}, { ...ROUTES, '/api/online_booking/public/page': [200, { ...PAGE, require_email: true }] });
    await click(s.el('book'));
    expect(s.el('form-error')?.textContent?.trim()).toBe('Choose a service.');
    expect([s.says('name'), s.says('phone'), s.says('email')]).toEqual(['Write your name.', 'Write your mobile.', 'Write your email.']);
    expect(s.marked('name')).toBe(true);
    await ionChecked(s.el('service-v1'), true);
    expect(s.el('form-error')?.textContent?.trim()).toBe('Choose a day and a free time.');
    await ionValue(s.el('name'), 'Marta', 'ionInput');
    expect([s.says('name'), s.says('phone')]).toEqual(['', 'Write your mobile.']);
    await ionValue(s.el('phone'), '612345678', 'ionInput');
    await ionValue(s.el('email'), 'marta@example.com', 'ionInput');
    await click(s.el('book'));
    expect(s.el('form-error')?.textContent?.trim()).toBe('Choose a day and a free time.');
    await pick(s.el('day'), '2030-03-05');
    await settle();
    await click(s.el('time-10:00'));
    expect([s.notice(), s.el('booked')]).toEqual([false, null]);
  });

  it('books with the time, the name and the mobile, and shows the number, the message and the link', async () => {
    const s = await setup();
    await bookWith(s, { name: 'Marta Gil', phone: '612 345 678' });
    expect(s.sent().at(-1)).toEqual({
      method: 'POST',
      path: '/api/online_booking/public/book',
      query: {},
      body: {
        service_ids: ['v1'],
        start: '2030-03-05T10:00',
        name: 'Marta Gil',
        phone: '612 345 678',
        email: '',
        notes: '',
        attempt_key: expect.stringMatching(/^booking-[0-9a-f-]{36}$/),
      },
    });
    expect(s.el('booked')?.textContent).toContain('Booking APT-20300304-0001');
    expect(s.el('booked')?.textContent).toContain('Your booking is confirmed. See you soon!');
    expect(s.el('token')?.textContent).toContain('t'.repeat(43));
  });

  it('sees the booking with the link and cancels it within the policy', async () => {
    const s = await setup();
    await bookWith(s, { name: 'Marta Gil', phone: '612345678' });
    await click(s.el('view'));
    await settle();
    expect(s.el('status')?.textContent).toContain('Confirmed');
    expect(s.el('status')?.textContent).toContain('You may cancel it until Monday, March 4, 2030 · 10:00 AM.');
    expect(s.el('status')?.textContent).toContain('Cancel 24 h ahead.');
    await click(s.el('cancel'));
    await settle();
    expect(s.sent().at(-1)?.path).not.toBe('/api/online_booking/public/cancel');
    await click(s.inDoc('ob-cancel-submit'));
    await settle();
    expect(s.sent().at(-1)).toMatchObject({ method: 'POST', path: '/api/online_booking/public/cancel', body: { token: 't'.repeat(43), reason: '' } });
    expect(s.el('status')?.textContent).toContain('Cancelled');
    expect(s.el('status')?.textContent).not.toContain('It can no longer be cancelled online.');
  });

  it('puts a refusal under its field, and a refused time above the button', async () => {
    const routes = {
      ...ROUTES,
      '/api/online_booking/public/book': [
        422,
        { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { phone: 'That mobile is not a valid number.' } } },
      ],
    } as Record<string, [number, unknown]>;
    const s = await setup({}, routes);
    await bookWith(s, { name: 'Marta', phone: '12' });
    expect(s.says('phone')).toBe('That mobile is not a valid number.');
    expect(s.el('form-error')?.textContent).toContain('Invalid payload');
  });

  describe('a refusal by fields (hub#854, as FormModal and the Services settings do: hub#821)', () => {
    const NAME = 'Enter the full name.';
    const PHONE = 'That mobile is not a valid number.';

    /** Books with a name and a mobile (an email and a note too) the server refuses by `fields`. */
    async function refused(fields: Record<string, string> = { name: NAME, phone: PHONE }) {
      const routes = {
        ...ROUTES,
        '/api/online_booking/public/book': [422, { error: { code: 'invalid_payload', message: 'Invalid payload', fields } }],
      } as Record<string, [number, unknown]>;
      const s = await setup({}, routes);
      await bookWith(s, { name: 'M', phone: '12', email: 'marta@', notes: 'x'.repeat(10) });
      return s;
    }

    it('the notice goes as soon as something is changed, and a field’s message as soon as that field is', async () => {
      const s = await refused();
      expect(s.notice()).toBe(true);
      expect([s.says('name'), s.says('phone')]).toEqual([NAME, PHONE]);
      await ionValue(s.el('phone'), '612 345 678', 'ionInput');
      expect(s.notice()).toBe(false);
      expect([s.says('phone'), s.marked('phone')]).toEqual(['', false]);
      expect([s.says('name'), s.marked('name')]).toEqual([NAME, true]);
    });

    it('another time is a change too: the notice goes, and no field’s message', async () => {
      const s = await refused();
      await click(s.el('time-10:30'));
      expect(s.notice()).toBe(false);
      expect([s.says('name'), s.says('phone')]).toEqual([NAME, PHONE]);
    });

    it.each([
      ['another service', (s: Awaited<ReturnType<typeof refused>>) => ionChecked(s.el('service-v2'), true)],
      ['another professional', (s: Awaited<ReturnType<typeof refused>>) => ionValue(s.el('staff'), 'm1', 'ionChange')],
      ['another day', (s: Awaited<ReturnType<typeof refused>>) => pick(s.el('day'), '2030-03-06')],
    ])('%s is a change too: the notice goes, and no field’s message', async (_, change) => {
      const s = await refused();
      await change(s);
      expect(s.notice()).toBe(false);
      expect([s.says('name'), s.says('phone')]).toEqual([NAME, PHONE]);
    });

    it('the email and the note are fields too: each message goes with its own field', async () => {
      const EMAIL = 'Enter a valid email address.';
      const NOTES = 'This business takes no notes.';
      const s = await refused({ email: EMAIL, notes: NOTES });
      expect([s.says('email'), s.says('notes')]).toEqual([EMAIL, NOTES]);
      await ionValue(s.el('email'), 'marta@example.com', 'ionInput');
      expect([s.says('email'), s.says('notes')]).toEqual(['', NOTES]);
      await ionValue(s.el('notes'), '', 'ionInput');
      expect([s.says('email'), s.says('notes')]).toEqual(['', '']);
    });

    it('the next refusal says it all again', async () => {
      const s = await refused();
      await ionValue(s.el('name'), 'Ma', 'ionInput');
      await ionValue(s.el('phone'), '123', 'ionInput');
      expect([s.notice(), s.says('name'), s.says('phone')]).toEqual([false, '', '']);
      await click(s.el('book'));
      await settle();
      expect([s.notice(), s.says('name'), s.says('phone'), s.marked('phone')]).toEqual([true, NAME, PHONE, true]);
    });

    it('a refusal that names no field is said until something is typed', async () => {
      const routes = {
        ...ROUTES,
        '/api/online_booking/public/book': [409, { error: { code: 'online_booking.slot_taken', message: 'That time has just been taken.' } }],
      } as Record<string, [number, unknown]>;
      const s = await setup({}, routes);
      await bookWith(s, { name: 'Marta Gil', phone: '612 345 678' });
      expect(s.el('form-error')?.textContent).toContain('That time has just been taken.');
      await ionValue(s.el('name'), 'Marta Gil Ruiz', 'ionInput');
      expect(s.el('form-error')).toBeNull();
    });
  });

  describe('the free times are read again when the chosen one may be gone', () => {
    const TAKEN = 'That time is no longer free. Pick another one.';
    const fillOf = (time: HTMLElement) => (time as HTMLElement & { fill?: string }).fill;
    const asked = (s: Awaited<ReturnType<typeof setup>>) => s.sent().filter((call) => call.path.endsWith('/public/slots')).length;

    /** Books at 10:00, refused with `code`; from then on the day offers `left`. */
    async function refusedBooking(left: PublicSlotsOut['slots'], [status, code] = [409, 'online_booking.time_taken']) {
      const day = { ...SLOTS };
      const s = await setup({}, {
        ...ROUTES,
        '/api/online_booking/public/slots': async () => Response.json(day),
        '/api/online_booking/public/book': async () => {
          day.slots = left;
          return Response.json({ error: { code, message: TAKEN } }, { status });
        },
      });
      await bookWith(s, { name: 'Marta Gil', phone: '612 345 678', notes: 'Short, please' });
      return s;
    }

    it('a time somebody else has just taken is offered no more, with the notice in sight and what she wrote kept', async () => {
      const s = await refusedBooking(SLOTS.slots.slice(1));
      expect(asked(s)).toBe(2);
      expect([s.el('time-10:00'), fillOf(s.el('time-10:30'))]).toEqual([null, 'outline']);
      expect(s.el('form-error')?.textContent).toContain(TAKEN);
      expect([s.el('name').value, s.el('phone').value, s.el('notes').value]).toEqual(['Marta Gil', '612 345 678', 'Short, please']);
      await click(s.el('book'));
      expect(s.el('form-error')?.textContent?.trim()).toBe('Choose a day and a free time.');
      expect(s.sent().filter((call) => call.path.endsWith('/public/book'))).toHaveLength(1);
      await click(s.el('time-10:30'));
      expect(s.notice()).toBe(false);
    });

    it('with no time left that day, it says so', async () => {
      const s = await refusedBooking([]);
      expect(s.el('no-times')).not.toBeNull();
      expect(s.el('form-error')?.textContent).toContain(TAKEN);
    });

    it('refused for something else, the time still free stays chosen', async () => {
      const s = await refusedBooking(SLOTS.slots, [409, 'online_booking.too_many_upcoming']);
      expect(fillOf(s.el('time-10:00'))).toBe('solid');
    });

    it('a field refused does not read them again', async () => {
      expect(asked(await refusedBooking(SLOTS.slots, [422, 'online_booking.phone_invalid']))).toBe(1);
    });

    it('the same day picked again reads them again too', async () => {
      const day = { ...SLOTS };
      const s = await setup({}, { ...ROUTES, '/api/online_booking/public/slots': async () => Response.json(day) });
      await chooseUpToATime(s);
      day.slots = SLOTS.slots.slice(1);
      await pick(s.el('day'), '2030-03-05');
      await settle();
      expect([asked(s), s.el('time-10:00')]).toEqual([2, null]);
      expect(s.el('time-10:30')).not.toBeNull();
    });
  });

  it('says the page is off when the business takes no online bookings', async () => {
    const s = await setup({}, {
      '/api/online_booking/public/page': [
        404,
        { error: { code: 'online_booking.page_disabled', message: 'This business does not take online bookings right now.' } },
      ],
    });
    expect(s.el('error')?.textContent).toContain('This business does not take online bookings right now.');
    expect(s.el('service-v1')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.find('ob-preview').text()).toContain('Vista previa de la página de reservas');
    expect(s.el('book')?.textContent).toContain('Reservar');
  });
});
