// The document window after charging an appointment whole offers to book the next one (APPOINTMENT-F17): a text
// button beside «Print», only while the sale comes from an appointment, the person may book and Appointments'
// settings ask for it. A tap closes the window and goes to the agenda with the appointment charged.
import { describe, expect, it } from 'vitest';

import type { SessionMe } from '@erplora/ui/shell';

import { flush, MANAGER, type MountOptions, mountSale } from '../../__tests__/mount-sale';
import { LETTERHEAD, saleOut, SETTINGS } from './__tests__/fixtures';
import DocumentModal from './DocumentModal.vue';

const APPOINTMENT_SETTINGS = '/api/appointment/settings';
const MAY_BOOK: SessionMe = { ...MANAGER, permissions: [...MANAGER.permissions, 'appointment.add_appointment'] };
type Answer = [number, unknown];

async function setup(props: Record<string, unknown> = {}, answer: Answer = [200, { offer_rebooking: true }], options: MountOptions = {}) {
  const m = await mountSale(DocumentModal, {
    props: { open: true, saleId: 's1', ...props },
    session: MAY_BOOK,
    answers: { [APPOINTMENT_SETTINGS]: answer },
    ...options,
  });
  await m.live();
  await m.result('sale.sale.get', saleOut());
  await m.result('sale.pos_settings.get', { ...SETTINGS, updated_at: null });
  await m.result('sale.letterhead.get', LETTERHEAD);
  const offer = () => m.inDoc('sale-document-book-next');
  const settingsRead = () => m.sent().some((call) => call.path === APPOINTMENT_SETTINGS);
  return { ...m, offer, settingsRead };
}

describe('DocumentModal: the next appointment of the one just charged', () => {
  it('offers it beside «Print», and a tap goes to the agenda with the appointment charged', async () => {
    const s = await setup({ appointmentId: 'a1' });
    expect(s.offer()?.textContent?.trim()).toBe('Book next appointment');
    expect(s.find('sale-document-print').exists()).toBe(true);
    s.offer()?.click();
    await flush();
    expect(s.router.currentRoute.value.fullPath).toBe('/appointment/agenda?rebook=a1');
    // The window closes: back on the till there is a new sale to make, not the paper of this one.
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('says it in Spanish', async () => {
    const s = await setup({ appointmentId: 'a1' }, undefined, { locale: 'es' });
    expect(s.offer()?.textContent?.trim()).toBe('Reservar la próxima cita');
  });

  it('offers nothing for a sale that comes from no appointment, without asking Appointments', async () => {
    const s = await setup();
    expect([s.offer(), s.settingsRead()]).toEqual([null, false]);
  });

  it('offers nothing while Appointments’ settings turn the offer off', async () => {
    const s = await setup({ appointmentId: 'a1' }, [200, { offer_rebooking: false }]);
    expect([s.offer(), s.settingsRead()]).toEqual([null, true]);
  });

  it('offers nothing when Appointments’ settings cannot be read', async () => {
    const s = await setup({ appointmentId: 'a1' }, [404, { error: { code: 'not_found', message: 'Not found' } }]);
    expect(s.offer()).toBeNull();
  });

  it('offers nothing to a person who may not book', async () => {
    const s = await setup({ appointmentId: 'a1' }, undefined, { session: MANAGER });
    expect([s.offer(), s.settingsRead()]).toEqual([null, false]);
  });
});
