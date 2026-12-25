// APPOINTMENT-F04: what the panel says an edited appointment will cost and last is what the server saves. A new
// professional alone keeps the price and the length booked; new services take the professional's own, or the catalog's.
import { describe, expect, it } from 'vitest';

import { BOOKED, SERVICES, setup } from '../__tests__/appointment-form';
import { click, page } from '../__tests__/mount-appointment';

type Catalog = Record<string, { price: number; duration_minutes: number; name: string; pricing_type?: string }>;

const CATALOG: Catalog = {
  // Dearer and longer today than when the appointment was booked (20.00, 30 min).
  cut: { name: 'Haircut', price: 2600, duration_minutes: 40 },
  colour: { name: 'Colour', price: 4500, duration_minutes: 60 },
};

/** The panel on an appointment of a cut with Ana; Leo does a cut at 80.00 in 60 minutes. The search lists `listed`. */
async function edit(booked = BOOKED, catalog = CATALOG, listed = Object.keys(catalog)) {
  const s = await setup({ appointment: booked });
  s.net.onApi(({ url }) => {
    const asked = new URL(url, 'http://a.localhost');
    const service = asked.searchParams.get('service_id');
    if (asked.pathname === '/api/service/services/for_sale') return Response.json({ ...SERVICES, rows: listed.map((id) => ({ id, is_bookable: true, ...catalog[id] })) });
    if (asked.pathname.startsWith('/api/service/services/')) return Response.json({ id: 'cut', ...catalog.cut });
    if (asked.pathname === '/api/staff/members') return Response.json(page([{ id: 's1', full_name: 'Ana López' }, { id: 's2', full_name: 'Leo Ruiz' }]));
    if (asked.pathname === '/api/service/assignments/eligible' && service === 'cut') {
      return Response.json(page([{ member_id: 's1', duration: 40, price: 2600 }, { member_id: 's2', duration: 60, price: 8000 }]));
    }
    return Response.json(page([]));
  });
  await s.businessIn();
  const total = () => s.inDoc('appointment-form-total')?.textContent ?? '';
  return { ...s, total };
}

describe('AppointmentFormModal: the price and the length of an edited appointment', () => {
  it('another professional alone keeps the ones booked, and only the professional is sent', async () => {
    const s = await edit();
    expect([s.total(), s.held()]).toEqual([expect.stringContaining('€20.00'), '30']);
    await s.pickStaff('s2', 'Leo Ruiz');
    expect([s.total(), s.held()]).toEqual([expect.stringContaining('€20.00'), '30']);
    s.answer(200, BOOKED);
    await click(s.submit());
    const sent = s.sent().find((call) => call.path === '/api/appointment/appointments/update');
    expect(sent?.body).toEqual({ id: 'a1', staff_id: 's2', confirm_overlap: false });
  });

  it('a length booked off the sum stays as booked with another professional', async () => {
    const s = await edit({ ...BOOKED, duration_minutes: 90 });
    await s.pickStaff('s2', 'Leo Ruiz');
    expect(s.held()).toBe('90');
  });

  it('searching the catalog changes neither: its price today is not the one booked', async () => {
    const s = await edit();
    await (s.servicePicker().props('search') as (q: string) => Promise<unknown>)('');
    await s.pickStaff('s2', 'Leo Ruiz');
    expect(s.total()).toContain('€20.00');
  });

  it('a service added takes every price and length as the server saves them: the professional’s own, else the catalog’s', async () => {
    const s = await edit();
    await s.pickStaff('s2', 'Leo Ruiz');
    await s.addService('colour', 'Colour');
    expect([s.total(), s.held()]).toEqual([expect.stringContaining('€125.00'), '120']);
    await click(s.inDoc('appointment-form-service-colour')?.querySelector('ion-button') ?? null);
    expect([s.total(), s.held()]).toEqual([expect.stringContaining('€20.00'), '30']);
  });

  it('a service booked free stays at nothing when another one is added, though the professional has a price for it', async () => {
    // The search lists only the service looked for: the panel knows the booked one by its booking alone.
    const free = { ...CATALOG, cut: { ...CATALOG.cut!, pricing_type: 'free' } };
    const s = await edit({ ...BOOKED, services: [{ ...BOOKED.services[0]!, price: 0 }] }, free, ['colour']);
    await s.pickStaff('s2', 'Leo Ruiz');
    await s.addService('colour', 'Colour');
    expect(s.total()).toContain('€45.00');
  });
});
