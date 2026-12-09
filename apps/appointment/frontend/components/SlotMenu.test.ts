// APPOINTMENT-F01, F16: whoever may book and block time chooses, at the free slot tapped, «New appointment» or «Block
// this slot» (Fresha and Treatwell offer both at an empty slot), each with its icon and its words.
import { defineComponent, toRaw } from 'vue';
import { describe, expect, it } from 'vitest';

import { click, mountAppointment, settle } from '../__tests__/mount-appointment';
import SlotMenu from './SlotMenu.vue';

/** Ionic's popover as a box that shows its content while open: Ionic's overlay does not present in happy-dom. */
const Popover = defineComponent({
  name: 'IonPopover',
  props: { isOpen: Boolean, event: { type: null, default: undefined } },
  emits: ['didDismiss'],
  template: '<div v-if="isOpen"><slot /></div>',
});

/** The words of an item as a person reads them: Ionic's label patches its own text in happy-dom. */
const said = (el: Element): string => el.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

async function setup(locale: 'en' | 'es' = 'en') {
  const tap = new MouseEvent('click');
  const m = await mountAppointment(SlotMenu, {
    props: { tap, label: '10:00 AM with Ana López' },
    stubs: { IonPopover: Popover },
    locale,
  });
  await settle();
  return { ...m, tap };
}

describe('SlotMenu', () => {
  it('opens at the slot tapped with both choices, each with its icon', async () => {
    const s = await setup();
    expect(toRaw(s.wrapper.getComponent(Popover).props('event'))).toBe(s.tap);
    expect(s.find('appointment-slot-menu').attributes('aria-label')).toBe('10:00 AM with Ana López');
    expect(said(s.find('appointment-slot-menu-book').element)).toBe('New appointment');
    expect(said(s.find('appointment-slot-menu-block').element)).toBe('Block this slot');
    expect(s.find('appointment-slot-menu-book').find('ion-icon').exists()).toBe(true);
    expect(s.find('appointment-slot-menu-block').find('ion-icon').exists()).toBe(true);
  });

  it('says what was chosen, and closing it chooses nothing', async () => {
    const s = await setup();
    await click(s.find('appointment-slot-menu-book').element);
    await click(s.find('appointment-slot-menu-block').element);
    s.wrapper.getComponent(Popover).vm.$emit('didDismiss');
    await settle();
    expect([s.wrapper.emitted('choose'), s.wrapper.emitted('close')]).toEqual([[['book'], ['block']], [[]]]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect([said(s.find('appointment-slot-menu-book').element), said(s.find('appointment-slot-menu-block').element)]).toEqual([
      'Nueva cita',
      'Bloquear este hueco',
    ]);
  });
});
