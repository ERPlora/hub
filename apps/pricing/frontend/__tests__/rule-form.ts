// The discount rule's window as its tests open it: closed, then opened, with the business's money answered or not.
import { Combo } from '@erplora/ui/components';

import type { Business } from '../../../../base/frontend/operations/business';
import RuleFormModal from '../components/RuleFormModal.vue';
import { business } from './fixtures';
import { ionValue, MANAGER, mountPricing, settle } from './mount-pricing';

export type Control = HTMLElement & {
  label?: string;
  value?: unknown;
  errorText?: string;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  maxlength?: number;
};

export async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', session = MANAGER) {
  const m = await mountPricing(RuleFormModal, { props: { open: false, rule: null, ...props }, locale, session });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`pricing-rule-form-${name}`) as Control;
  const save = () => m.inDoc('pricing-rule-form-submit') as Control;
  const combo = (testid: string) =>
    m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === `pricing-rule-form-${testid}`)!;
  async function pick(testid: string, option: { id: string; label: string } | null) {
    combo(testid).vm.$emit('update:modelValue', option);
    await settle();
  }
  return { ...m, field, save, combo, pick };
}

/** The form opened and the business answered its money: in Spain unless `money` says another. */
export async function setupAnswered(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', money: Partial<Business> = {}) {
  const s = await setup(props, locale);
  await s.live();
  await s.result('base.business.get', business(money));
  return s;
}

export async function named(s: Awaited<ReturnType<typeof setup>>, code = 'TEN', name = 'Ten off') {
  await ionValue(s.field('code'), code, 'ionInput');
  await ionValue(s.field('name'), name, 'ionInput');
}
