// APPOINTMENT-F04: the allergy warning of the booked customer, read on screen from Customers' «Health and
// allergies» (customer.health.detail, customer.view) — never through the appointment read, which the assistant
// and API keys can reach. It warns when she has allergies, says nothing when she has none or it is still loading,
// and a read that fails says so unless the card is gone or the person may not view it.
import { describe, expect, it } from 'vitest';

import { errorFrame, mountAppointment, settle } from '../__tests__/mount-appointment';
import CustomerAllergyNotice from './CustomerAllergyNotice.vue';

const OP = 'customer.health.detail';
const health = (allergies: string) => ({
  customer_id: 'c9',
  consent: 'granted',
  consent_at: null,
  consent_by: '',
  consent_by_platform: false,
  notice_text: '',
  allergies,
  sensitivity_test_on: null,
  sensitivity_test_result: '',
  updated_at: null,
  updated_by: '',
});

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountAppointment(CustomerAllergyNotice, { props: { customerId: 'c9' }, locale });
  await m.live();
  return m;
}

describe('CustomerAllergyNotice', () => {
  it('reads her health on screen and warns with the allergies', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ customer_id: 'c9' }]);
    await s.result(OP, health('Penicillin'));
    expect(s.find('appointment-allergy-notice').text()).toContain('Allergies: Penicillin');
    expect(s.find('appointment-allergy-notice').classes()).toContain('written-lines');
  });

  it('says nothing when she has none, and while loading', async () => {
    const s = await setup();
    expect(s.find('appointment-allergy-notice').exists()).toBe(false);
    await s.result(OP, health(''));
    expect(s.find('appointment-allergy-notice').exists()).toBe(false);
  });

  it('a read that fails says so', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await settle();
    expect(s.find('appointment-allergy-error').text()).toContain('could not be loaded');
  });

  it('a card gone or no permission shows nothing', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'customer.customer_unavailable'));
    await settle();
    expect(s.find('appointment-allergy-notice').exists()).toBe(false);
    expect(s.find('appointment-allergy-error').exists()).toBe(false);
    s.net.lastStream().push(errorFrame(s.subId(OP), 'permission_denied'));
    await settle();
    expect(s.find('appointment-allergy-error').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.result(OP, health('Penicilina'));
    expect(s.find('appointment-allergy-notice').text()).toContain('Alergias: Penicilina');
  });
});
