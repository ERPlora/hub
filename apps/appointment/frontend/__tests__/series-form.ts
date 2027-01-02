// «New repeating appointment» and «Edit repeating appointment» (APPOINTMENT-F12, F14) opened, for the tests of the panel:
// Ana's weekly haircut for Lucía, what creating one answers, and how a person picks who, what and when.
import { Combo } from '@erplora/ui/components';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import CustomerSearch from '../../../customer/frontend/components/CustomerSearch.vue';
import SeriesFormModal from '../components/SeriesFormModal.vue';
import type { RecurringOut } from '../../../../frontend/generated/operation-types/appointment';
import { ionValue, mountAppointment, page, settle } from './mount-appointment';

type Control = HTMLElement & { label?: string; value?: unknown; disabled?: boolean; readonly?: boolean; required?: boolean };

export const SERIES: RecurringOut = {
  id: 'r1',
  customer_id: 'c1',
  customer_name: 'Lucía Pérez',
  staff_id: 's1',
  staff_name: 'Ana López',
  services: [{ service_id: 'cut', name: 'Haircut' }],
  service_names: 'Haircut',
  frequency: 'weekly',
  day_of_week: 0,
  time: '10:00:00',
  duration_minutes: 30,
  start_date: '2026-10-19',
  end_date: null,
  max_occurrences: null,
  ends: 'No end',
  is_active: true,
  split_from_id: null,
  created_at: '2026-10-14T10:00:00+02:00',
};
export const OUTCOME = { recurring: SERIES, booked: 13, already_booked: 0, skipped: [], next_from: null, to: '2027-01-12', upcoming_date: null };

export async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountAppointment(SeriesFormModal, {
    props: { open: false, series: null, businessToday: '2026-10-14', ...props },
    locale,
  });
  m.answerBy({
    '/api/service/services/for_sale': [200, page([{ id: 'cut', name: 'Haircut', price: 2000, duration_minutes: 30, is_bookable: true }])],
    '/api/staff/members': [200, page([{ id: 's1', full_name: 'Ana López' }])],
    '/api/service/assignments/eligible': [200, page([])],
  });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`series-form-${name}`) as Control;
  const submit = () => m.inDoc('series-form-submit') as Control;
  const combo = (testid: string) => m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === testid)!;
  /** A new series' customer (Lucía), service (Haircut) and professional (Ana), as a person picks them. */
  async function pickWhoAndWhat() {
    m.wrapper.findComponent(CustomerSearch).vm.$emit('update:modelValue', { customer_id: 'c1', customer_name: 'Lucía Pérez', customer_tax_id: '', customer_address: '', customer_country: '' });
    await (combo('series-form-service-add').props('search') as (q: string) => Promise<unknown>)('');
    combo('series-form-service-add').vm.$emit('update:modelValue', { id: 'cut', label: 'Haircut' });
    combo('series-form-staff').vm.$emit('update:modelValue', { id: 's1', label: 'Ana López' });
    await settle();
  }
  /** Who and what, then every Wednesday from 19 October 2026 at 11:00. */
  async function weeklyFrom19October() {
    await pickWhoAndWhat();
    await ionValue(field('weekday'), 2);
    await pick(field('start_date'), '2026-10-19');
    await pick(field('time'), '11:00');
  }
  return { ...m, field, submit, combo, pickWhoAndWhat, weeklyFrom19October };
}
