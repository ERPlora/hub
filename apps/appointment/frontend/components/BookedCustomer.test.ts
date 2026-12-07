// APPOINTMENT-F04: the booked customer at the top of «Edit appointment» — her name opens her card in Customers
// (only who may view customers), with the appointment's number, its status and the panel's hint. An erased
// customer keeps the erased label and no link.
import { describe, expect, it } from 'vitest';

import { BOOKED } from '../__tests__/appointment-form';
import { mountAppointment, OWNER } from '../__tests__/mount-appointment';
import BookedCustomer from './BookedCustomer.vue';

const NO_CARD_VIEW = { ...OWNER, permissions: OWNER.permissions.filter((p) => p !== 'customer.view') };

async function setup(appointment = BOOKED, session = OWNER, locale: 'en' | 'es' = 'en') {
  return mountAppointment(BookedCustomer, { props: { appointment }, session, locale });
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
});
