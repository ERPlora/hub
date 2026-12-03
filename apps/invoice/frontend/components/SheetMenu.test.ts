import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, watch } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import SheetMenu, { type SheetMenuOption } from './SheetMenu.vue';

const media = vi.hoisted(() => ({ phone: false }));
vi.mock('../../../../base/frontend/lib/phone', async () => {
  const { ref: vueRef } = await import('vue');
  return { usePhone: () => vueRef(media.phone) };
});

const Overlay = (name: string) =>
  defineComponent({
    name,
    props: { isOpen: Boolean, event: { type: null, default: undefined } },
    emits: ['didDismiss'],
    setup(props, { emit }) {
      watch(() => props.isOpen, (now) => !now && emit('didDismiss'));
    },
    template: `<div v-if="isOpen" data-stub="${name}"><slot /></div>`,
  });

const OPTIONS: SheetMenuOption[] = [
  { id: 'up', label: 'Move up', icon: 'ion:chevron-up-outline' },
  { id: 'remove', label: 'Remove', icon: 'ion:trash-outline', danger: true },
];

async function setup(phone: boolean) {
  media.phone = phone;
  const picked: string[] = [];
  const open = ref(true);
  const Host = defineComponent(() => () =>
    h(SheetMenu, { open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now), title: 'Not included', options: OPTIONS, testid: 'block-2-menu', onPick: (id: string) => picked.push(id) }),
  );
  const m = await mountInvoice(Host, { stubs: { IonPopover: Overlay('IonPopover'), IonModal: Overlay('IonModal') } });
  return { ...m, picked, open };
}

describe('SheetMenu', () => {
  it('opens beside what opened it on a wide screen, each option with its icon and its words', async () => {
    const s = await setup(false);
    expect(s.wrapper.find('[data-stub="IonPopover"]').exists()).toBe(true);
    expect(s.wrapper.find('[data-stub="IonModal"]').exists()).toBe(false);
    expect(s.find('block-2-menu-up').html()).toContain('Move up');
    expect(s.find('block-2-menu-up').find('ion-icon').exists()).toBe(true);
    expect(s.find('block-2-menu-remove').classes()).toContain('sheet-menu__item--danger');
  });

  it('comes up from the bottom on a phone, with its title and Cancel', async () => {
    const s = await setup(true);
    expect(s.wrapper.find('[data-stub="IonModal"]').exists()).toBe(true);
    expect(s.find('block-2-menu-title').text()).toBe('Not included');
    await click(s.find('block-2-menu-cancel').element);
    expect(s.open.value).toBe(false);
    expect(s.picked).toEqual([]);
  });

  it('closes and says what was picked', async () => {
    const s = await setup(false);
    await click(s.find('block-2-menu-remove').element);
    await flush();
    expect(s.picked).toEqual(['remove']);
    expect(s.open.value).toBe(false);
  });
});
