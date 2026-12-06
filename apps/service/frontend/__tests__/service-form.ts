// Test helper of «New service» and «Editing service — {name}» (ServiceFormModal): a service, the settings and the
// dialog opened in the shell, with its fields, its submit and its pickers at hand.
import { Combo } from '@erplora/ui/components';

import ServiceFormModal from '../components/ServiceFormModal.vue';
import type { ServiceOut } from '../operations/catalog';
import type { SettingsOut } from '../operations/settings';
import { type MountOptions, mountOpenDialog } from './mount-service';
import { aService } from './service';

export type Control = HTMLElement & { label?: string; value?: unknown; errorText?: string; helperText?: string; disabled?: boolean };

export const CUT: ServiceOut = aService();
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
  const m = await mountOpenDialog(ServiceFormModal, { props: { service, canChange }, locale, ...options });
  const field = (name: string) => m.inDoc(`service-form-${name}`) as Control;
  const save = () => m.inDoc('service-form-submit') as Control;
  const combo = (testid: string) =>
    m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === testid)!;
  return { ...m, field, save, combo };
}
