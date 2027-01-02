// What the tests of the staff member dialog share: a person's row, record and pay, the roles and accounts it offers,
// what the server answers, and `setup()`, which opens the dialog with the business already known.
import { Combo, type ComboOption } from '@erplora/ui/components';

import MemberFormModal from '../components/MemberFormModal.vue';
import type { MemberRowOut, RoleOut } from '../../../../frontend/generated/operation-types/staff';
import { BUSINESS, business, mountStaff, type MountOptions, page, settle } from './mount-staff';

export type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; errorText?: string; readonly?: boolean; disabled?: boolean };

const role = (id: string, name: string, is_active = true): RoleOut => ({ id, name, description: '', color: '', order: 0, is_active, member_count: 0 });
const ROLES = page([role('r1', 'Stylist'), role('r2', 'Receptionist')]);

export const ROW: MemberRowOut = {
  id: 'm1',
  first_name: 'Ana',
  last_name: 'López',
  full_name: 'Ana López',
  email: 'ana@example.com',
  phone: '600',
  employee_number: 'E-7',
  role_id: 'r3',
  role_name: 'Barber',
  user_id: '4',
  status: 'active',
  is_bookable: true,
  hire_date: '2024-02-01',
  color: '#AA3300',
  field_values: {},
  hourly_rate: null,
};
export const DETAIL = { ...ROW, specialties: 'Colour', bio: 'Ten years.', created_at: '2026-01-01T10:00:00Z', updated_at: '2026-01-01T10:00:00Z' };
export const PAY = { id: 'm1', user_id: '4', full_name: 'Ana López', role_id: 'r3', role_name: 'Barber', status: 'active', hourly_rate: 1250, commission_rate: '12.50', notes: 'Mornings.' };
const ACCOUNTS = page([
  { user_id: '4', name: 'Ana López' },
  { user_id: '9', name: 'Bea Ruiz' },
]);

export const ROUTES = {
  '/api/staff/accounts': [200, ACCOUNTS],
  '/api/staff/roles': [200, ROLES],
  '/api/staff/members/detail': [200, DETAIL],
  '/api/staff/members/compensation': [200, page([PAY])],
  '/api/staff/members': [201, DETAIL],
  '/api/staff/members/update': [200, DETAIL],
} as Record<string, [number, unknown]>;

export async function setup(
  member: MemberRowOut | null = null,
  options: MountOptions & { routes?: Record<string, [number, unknown]>; business?: Parameters<typeof business>[0] | null } = {},
) {
  const m = await mountStaff(MemberFormModal, { props: { open: false, member }, ...options });
  m.answerBy({ ...ROUTES, ...options.routes });
  // The business answered before the dialog opens: in Spain unless `options.business` says another; `null`, not yet.
  if (options.business !== null) {
    await m.live();
    await m.result(BUSINESS, business(options.business));
  }
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  await settle();
  const field = (name: string) => m.inDoc(`staff-member-form-${name}`) as Control;
  const options_ = (name: string) => [...field(name).querySelectorAll('ion-select-option')].map((o) => [(o as Control).value, o.textContent?.trim()]);
  /** The Combo of a field (`role_id`, `user_id`). */
  const combo = (name: string) => m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === `staff-member-form-${name}`);
  /** What a Combo offers for `query` (`''`: on opening), as [id, label]. */
  async function choices(name: string, query = '') {
    const search = combo(name)?.props('search') as ((q: string) => Promise<ComboOption[]>) | undefined;
    if (!search) throw new Error(`${name} is not a Combo with a server search`);
    const found = await search(query);
    await settle();
    return found.map((o) => [o.id, o.label]);
  }
  /** Picks, in a Combo, the option of `id` it offers on opening. */
  async function choose(name: string, id: string) {
    const search = combo(name)?.props('search') as ((q: string) => Promise<ComboOption[]>) | undefined;
    if (!search) throw new Error(`${name} is not a Combo with a server search`);
    const option = (await search('')).find((o) => o.id === id);
    if (!option) throw new Error(`${name} offers no ${id}`);
    combo(name)!.vm.$emit('update:modelValue', option);
    await settle();
  }
  const save = () => m.inDoc('staff-member-form-submit') as Control;
  const posts = () => m.sent().filter((c) => c.method === 'POST');
  return { ...m, field, options: options_, combo, choices, choose, save, posts };
}
