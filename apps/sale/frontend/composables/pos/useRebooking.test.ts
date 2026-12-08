// What the till offers once an appointment is charged whole: to book the next one (APPOINTMENT-F17). Offered while
// the document window is open on a sale that comes from an appointment, the person may book and Appointments' settings
// ask for it; a tap goes to the agenda by its address with the appointment charged. Unreadable settings offer nothing.
import { describe, expect, it } from 'vitest';
import type { SessionMe } from '@erplora/ui/shell';
import { shallowRef } from 'vue';

import { MANAGER, mountComposable, settle } from '../../__tests__/mount-sale';
import { type Rebooking, useRebooking } from './useRebooking';

const SETTINGS = '/api/appointment/settings';
const ON = { default_duration: 60, offer_rebooking: true, timezone: 'Europe/Madrid' };
const MAY_BOOK = { ...MANAGER, permissions: [...MANAGER.permissions, 'appointment.add_appointment'] };

async function setup(answer: [number, unknown] = [200, ON], session: SessionMe = MAY_BOOK) {
  const open = shallowRef(false);
  const appointmentId = shallowRef<string | null>(null);
  let rebooking!: Rebooking;
  const m = await mountComposable(
    () => {
      rebooking = useRebooking(open, appointmentId);
    },
    { session },
  );
  m.net.onApi(() => Response.json(answer[1], { status: answer[0] }));
  const reads = () => m.sent().filter((call) => call.path === SETTINGS).map((call) => call.query);
  return { ...m, rebooking, open, appointmentId, reads };
}

describe('useRebooking', () => {
  it('offers once the document window opens on a sale that comes from an appointment and the settings ask for it', async () => {
    const s = await setup();
    expect(s.rebooking.offers.value).toBe(false);
    s.appointmentId.value = 'a1';
    s.open.value = true;
    await settle();
    expect(s.reads()).toEqual([{}]);
    expect(s.rebooking.offers.value).toBe(true);
  });

  it('a tap goes to the agenda with the appointment charged, which opens its booking panel from there', async () => {
    const s = await setup();
    s.appointmentId.value = 'a1';
    s.open.value = true;
    await settle();
    s.rebooking.bookNext();
    await settle();
    expect(s.router.currentRoute.value.fullPath).toBe('/appointment/agenda?rebook=a1');
  });

  it('offers nothing while the window is closed, without an appointment, or once the window closes again', async () => {
    const s = await setup();
    s.appointmentId.value = 'a1';
    await settle();
    expect([s.rebooking.offers.value, s.reads()]).toEqual([false, []]);
    s.open.value = true;
    await settle();
    expect(s.rebooking.offers.value).toBe(true);
    s.open.value = false;
    await settle();
    expect(s.rebooking.offers.value).toBe(false);
  });

  it("offers nothing when Appointments’ settings turn the offer off", async () => {
    const s = await setup([200, { ...ON, offer_rebooking: false }]);
    s.appointmentId.value = 'a1';
    s.open.value = true;
    await settle();
    expect([s.rebooking.offers.value, s.reads()]).toEqual([false, [{}]]);
  });

  it('offers nothing to a person who may not book, without asking the settings', async () => {
    const s = await setup([200, ON], MANAGER);
    s.appointmentId.value = 'a1';
    s.open.value = true;
    await settle();
    expect([s.rebooking.offers.value, s.reads()]).toEqual([false, []]);
  });

  it('drops a late answer to an older ask: the window moved to another appointment whose settings could not be read', async () => {
    const s = await setup();
    const held: ((response: Response) => void)[] = [];
    s.net.onApi(() => new Promise<Response>((resolve) => held.push(resolve)));
    s.appointmentId.value = 'a1';
    s.open.value = true;
    await settle();
    s.appointmentId.value = 'a2';
    await settle();
    expect(held).toHaveLength(2);
    held[1](Response.json({}, { status: 503 }));
    await settle();
    held[0](Response.json(ON));
    await settle();
    expect(s.rebooking.offers.value).toBe(false);
  });

  it('offers nothing when the settings cannot be read (Appointments off in the business, no network)', async () => {
    for (const answer of [[404, {}], [503, {}]] as [number, unknown][]) {
      const s = await setup(answer);
      s.appointmentId.value = 'a1';
      s.open.value = true;
      await settle();
      expect(s.rebooking.offers.value).toBe(false);
    }
  });
});
