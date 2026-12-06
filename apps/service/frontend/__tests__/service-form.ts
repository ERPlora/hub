// Test helper of «New service» and «Editing service — {name}» (ServiceFormModal): a service, the settings and the
// dialog opened in the shell, with its fields, its submit and its pickers at hand.
import { Combo } from '@erplora/ui/components';

import ServiceFormModal from '../components/ServiceFormModal.vue';
import type { ServiceOut } from '../operations/catalog';
import type { SettingsOut } from '../operations/settings';
import { type MountOptions, mountService, settle } from './mount-service';

export type Control = HTMLElement & { label?: string; value?: unknown; errorText?: string; helperText?: string; disabled?: boolean };

export const CUT: ServiceOut = {
  id: 's1',
  name: 'Cut',
  description: '',
  short_description: '',
  category_id: 'c1',
  category_name: 'Hair',
  pricing_type: 'fixed',
  price: 2000,
  min_price: null,
  max_price: null,
  cost: 0,
  duration_minutes: 30,
  buffer_after: 0,
  processing_minutes: 0,
  finishing_minutes: 0,
  max_capacity: 1,
  is_bookable: true,
  requires_confirmation: false,
  allow_online_booking: true,
  sort_order: 0,
  is_featured: false,
  sku: '',
  barcode: '',
  notes: '',
  tax_category_id: 't1',
  tax_category_key: 'service.generic',
  tax_category_name: 'Service — generic',
  needs_tax_setup: false,
  status: 'active',
  is_active: true,
  archived_at: null,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
};
export const SETTINGS: SettingsOut = {
  default_duration: 60,
  default_buffer_time: 0,
  default_tax_category_id: 't1',
  default_tax_category_key: 'service.generic',
  default_tax_category_name: 'Service — generic',
  show_prices: true,
  show_duration: true,
  allow_online_booking: true,
  updated_at: null,
};

/** The dialog of `service` (`null`: «New service») opened in `locale`, to whoever may edit services unless
 *  `canChange: false` says otherwise. */
export async function setup(
  service: ServiceOut | null = null,
  locale: 'en' | 'es' = 'en',
  { canChange = true, ...options }: MountOptions & { canChange?: boolean } = {},
) {
  const m = await mountService(ServiceFormModal, { props: { open: false, service, canChange }, locale, ...options });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  await m.live();
  const field = (name: string) => m.inDoc(`service-form-${name}`) as Control;
  const save = () => m.inDoc('service-form-submit') as Control;
  const combo = (testid: string) =>
    m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === testid)!;
  return { ...m, field, save, combo };
}
