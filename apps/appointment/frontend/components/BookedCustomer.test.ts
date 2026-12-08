// APPOINTMENT-F04: the booked customer at the top of «Edit appointment» — her name opens her card in Customers
// (only who may view customers), asking the panel first and closing it, with the appointment's number, its status,
// her allergies and the panel's hint. An erased customer keeps the erased label and no link.
import { describe, expect, it, vi } from 'vitest';

import { BOOKED } from '../__tests__/appointment-form';
import { click, mountAppointment, OWNER } from '../__tests__/mount-appointment';
import BookedCustomer from './BookedCustomer.vue';

const NO_CARD_VIEW = { ...OWNER, permissions: OWNER.permissions.filter((p) => p !== 'customer.view') };
const HEALTH = 'customer.health.detail';

async function setup(appointment = BOOKED, session = OWNER, locale: 'en' | 'es' = 'en', mayLeave = async () => true) {
  return mountAppointment(BookedCustomer, { props: { appointment, mayLeave }, session, locale });
}

describe('BookedCustomer', () => {
  it("the customer's name opens her card", async () => {
    const s = await setup();
    const link = s.find('appointment-customer-card-link');
    expect(link.exists()).toBe(true);
    expect(link.attributes('href')).toBe('/customer/customers/c9');
    expect(link.text()).toBe('Lucía Pérez');
  });

  it('keeps the number, the status and the hint', async () => {
    const s = await setup();
    const text = s.find('appointment-form-booked').text();
    expect(text).toMatch(/APT-20261019-0001.*Confirmed/s);
    expect(text).toContain('Change the slot, the services or the professional.');
  });

  it('without customer.view the name is not a link', async () => {
    const s = await setup(BOOKED, NO_CARD_VIEW);
    expect(s.find('appointment-customer-card-link').exists()).toBe(false);
    expect(s.find('appointment-form-booked').text()).toContain('Lucía Pérez');
  });

  it('an erased customer keeps the erased label and no link', async () => {
    const s = await setup({ ...BOOKED, customer_name: '' });
    expect(s.find('appointment-customer-card-link').exists()).toBe(false);
    expect(s.find('appointment-form-booked').text()).toContain('Deleted customer');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ ...BOOKED, customer_name: '' }, OWNER, 'es');
    expect(s.find('appointment-form-booked').text()).toContain('Cliente borrado');
  });

  it('warns of her allergies, read from her card', async () => {
    const s = await setup();
    await s.live();
    expect(s.params(HEALTH)).toEqual([{ customer_id: 'c9' }]);
    await s.result(HEALTH, { customer_id: 'c9', consent: 'granted', allergies: 'Penicillin' });
    expect(s.find('appointment-allergy-notice').text()).toContain('Allergies: Penicillin');
  });

  it('without customer.view her health is never asked', async () => {
    const s = await setup(BOOKED, NO_CARD_VIEW);
    await s.reopen();
    expect(s.params(HEALTH)).toEqual([]);
  });

  it('her name asks the panel first, then closes it and opens her card', async () => {
    const mayLeave = vi.fn(async () => true);
    const s = await setup(BOOKED, OWNER, 'en', mayLeave);
    await click(s.find('appointment-customer-card-link').element);
    expect(mayLeave).toHaveBeenCalledOnce();
    expect(s.wrapper.emitted('leave')).toHaveLength(1);
    expect(s.router.currentRoute.value.path).toBe('/customer/customers/c9');
  });

  it('kept editing, her name stays on the panel', async () => {
    const s = await setup(BOOKED, OWNER, 'en', async () => false);
    await click(s.find('appointment-customer-card-link').element);
    expect(s.wrapper.emitted('leave')).toBeUndefined();
    expect(s.router.currentRoute.value.path).toBe('/appointment/agenda');
  });
});
