// What the tests of «New ticket» share: `openTicketForm()`, which opens the dialog with what the API answers, and its
// fields by name.
import { Combo } from '@erplora/ui/components';
import type { Component } from 'vue';

import TicketFormModal from '../components/TicketFormModal.vue';
import { mountKitchen, settle } from './mount-kitchen';

export type Control = HTMLElement & { value?: unknown; disabled?: boolean; label?: string };

/** A prop of a mounted component, whatever its type (a generic component's props read as `never`). */
export const prop = (wrapper: { props: () => unknown }, name: string): unknown => (wrapper.props() as Record<string, unknown>)[name];

export async function openTicketForm(props: Record<string, unknown> = {}, answers: Record<string, [number, unknown]> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountKitchen(TicketFormModal, { props: { open: false, defaultType: 'takeaway', ...props }, answers, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`kitchen-ticket-form-${name}`) as Control;
  const combo = (index: number) =>
    m.wrapper.findAllComponents(Combo as unknown as Component).find((c) => prop(c, 'testid') === `kitchen-ticket-form-dish-${index}-product`);
  return { ...m, field, combo, closed: () => prop(m.wrapper, 'open') === false };
}
