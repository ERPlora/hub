// The booking page books with what it showed of each service (ONLINE_BOOKING-F01): its price, how it is priced and how
// long it lasts, with the professional chosen or with no preference. When the business changed a service while she was
// booking, nothing is booked: the page reads the services and the free times again, keeps what she chose and wrote,
// says so in sight, and booking again sends what it shows now.
import { describe, expect, it } from 'vitest';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import type { PageOut, PublicServiceOut, PublicSlotsOut } from '../operations';
import { business, click, ionChecked, ionValue, mountOnlineBooking, page, settle } from '../__tests__/mount-online-booking';
import { BOOKED } from '../__tests__/public-booking';
import PreviewPage from './PreviewPage.vue';

const CHANGED =
  'The price or the length of a service changed while you were booking: the page shows it now. Check it and book again.';
const PAGE = { title: 'Salón Lucía', allow_staff_selection: true, require_email: false, allow_notes: true } as PageOut;
const ANA = { id: 'm1', name: 'Ana López', price: 3000, pricing_type: 'fixed', duration_minutes: 45 } as const;
const CUT: PublicServiceOut = {
  id: 'v1',
  name: 'Haircut',
  description: '',
  category: '',
  price: 2000,
  pricing_type: 'fixed',
  duration_minutes: 30,
  professionals: [ANA],
};
const HIDDEN: PublicServiceOut = { ...CUT, id: 'v2', name: 'Colour', price: null, pricing_type: null, duration_minutes: null, professionals: [] };
const SLOTS: PublicSlotsOut = {
  date: '2030-03-05',
  timezone: 'Europe/Madrid',
  duration_minutes: 30,
  slots: [{ start: '2030-03-05T10:00:00+01:00', end: '2030-03-05T10:30:00+01:00', professionals: [{ id: ANA.id, name: ANA.name }] }],
};
const refusal = () => Response.json({ error: { code: 'online_booking.shown_changed', message: CHANGED } }, { status: 409 });

/** The page whose services are `listed`, read again after each refused booking; `refusals` bookings are refused. */
async function setup(listed: PublicServiceOut[][], refusals = 0) {
  let refused = 0;
  const lists = [...listed];
  const m = await mountOnlineBooking(PreviewPage, {
    path: '/online_booking/preview',
    answers: {
      '/api/online_booking/public/page': [200, PAGE],
      '/api/online_booking/public/services': async () => Response.json(page(lists.length > 1 ? lists.shift()! : lists[0], 2, 100)),
      '/api/online_booking/public/slots': [200, SLOTS],
      '/api/online_booking/public/book': async () => (refused++ < refusals ? refusal() : Response.json(BOOKED)),
    },
  });
  await settle();
  await m.live();
  await m.result('base.business.get', business());
  const el = (testid: string) => m.inDoc(`ob-preview-${testid}`) as HTMLElement & { value?: unknown };
  const books = () => m.sent().filter((call) => call.path.endsWith('/public/book')).map((call) => call.body as Record<string, unknown>);
  const asked = (what: string) => m.sent().filter((call) => call.path.endsWith(`/public/${what}`)).length;
  return { ...m, el, books, asked };
}

async function book(s: Awaited<ReturnType<typeof setup>>, { services = ['v1'], staff = '' } = {}) {
  for (const id of services) await ionChecked(s.el(`service-${id}`), true);
  if (staff) await ionValue(s.el('staff'), staff, 'ionChange');
  await pick(s.el('day'), '2030-03-05');
  await settle();
  await click(s.el('time-10:00'));
  await ionValue(s.el('name'), 'Marta Gil', 'ionInput');
  await ionValue(s.el('phone'), '612 345 678', 'ionInput');
  await ionValue(s.el('notes'), 'Short, please', 'ionInput');
  await click(s.el('book'));
  await settle();
}

const terms = (price: number | null, minutes: number | null, pricing: string | null = 'fixed') => ({
  price,
  pricing_type: pricing,
  duration_minutes: minutes,
});

describe('PreviewPage when a service changes while she books', () => {
  it('books with what it showed of each service, with no preference', async () => {
    const s = await setup([[CUT, HIDDEN]]);
    await book(s, { services: ['v1', 'v2'] });
    expect(s.books()[0].shown_terms).toEqual([terms(2000, 30), terms(null, null, null)]);
    expect(s.el('booked')).not.toBeNull();
  });

  it('with a professional chosen, books with her own price and length', async () => {
    const s = await setup([[CUT]]);
    await book(s, { staff: ANA.id });
    expect(s.books()[0].shown_terms).toEqual([terms(3000, 45)]);
  });

  it('refused: reads the services and the free times again and says so in sight, keeping what she wrote', async () => {
    const s = await setup([[CUT], [{ ...CUT, price: 2500, duration_minutes: 45 }]], 1);
    await book(s);
    expect(s.el('form-error')?.textContent).toContain(CHANGED);
    expect(s.el('booked')).toBeNull();
    expect([s.asked('services'), s.asked('slots')]).toEqual([2, 2]);
    expect(s.el('service-v1')?.textContent).toContain('€25.00 · 45 min');
    expect([s.el('name').value, s.el('phone').value, s.el('notes').value]).toEqual(['Marta Gil', '612 345 678', 'Short, please']);
  });

  it('booking again sends what the page shows now, and she is booked', async () => {
    const s = await setup([[CUT], [{ ...CUT, price: 2500, duration_minutes: 45 }]], 1);
    await book(s);
    await click(s.el('book'));
    await settle();
    expect(s.books().map((body) => body.shown_terms)).toEqual([[terms(2000, 30)], [terms(2500, 45)]]);
    expect(s.el('booked')).not.toBeNull();
  });
});
