// «Block time» (APPOINTMENT-F16) opened as the agenda opens it, for the tests of the dialog: a new block from a slot
// tapped, or a block that is there, and what the dialog sends and offers.
import { DateField, TimeField } from '@erplora/ui/components';

import BlockedTimeModal from '../components/BlockedTimeModal.vue';
import { mountAppointment, settle } from './mount-appointment';

/** The slot of Ana's tapped on 9 December 2026 at 14:00. */
export const PRESET = { day: '2026-12-09', time: '14:00', staffId: 's1', staffName: 'Ana López' };

export async function setup(props: Record<string, unknown>, locale: 'en' | 'es' = 'en') {
  const m = await mountAppointment(BlockedTimeModal, { props: { open: false, block: null, preset: null, ...props }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  /** Chooses `value` in the day or time field `testid`, as its calendar or clock would. */
  const pick = async (testid: string, value: string) => {
    const fields = [...m.wrapper.findAllComponents(DateField), ...m.wrapper.findAllComponents(TimeField)];
    fields.find((field) => (field.props() as { testid?: string }).testid === testid)?.vm.$emit('update:modelValue', value);
    await settle();
  };
  /** The types the dialog offers, each with what it reads. */
  const kinds = () =>
    [...(m.inDoc('appointment-block-type')?.querySelectorAll('ion-select-option') ?? [])].map((option) => [
      (option as HTMLIonSelectOptionElement).value,
      option.innerHTML.trim(),
    ]);
  const sentBodies = () => m.sent().filter((call) => call.path.startsWith('/api/appointment/blocked_times'));
  return { ...m, pick, kinds, sentBodies };
}
