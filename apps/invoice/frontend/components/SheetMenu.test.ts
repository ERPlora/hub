import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { overlayStub } from '../__tests__/sheet';
import SheetMenu, { type SheetMenuOption } from './SheetMenu.vue';

const media = vi.hoisted(() => ({ phone: false }));
vi.mock('../../../../base/frontend/lib/phone', async () => {
  const { ref: vueRef } = await import('vue');
  return { usePhone: () => vueRef(media.phone) };
});


const OPTIONS: SheetMenuOption[] = [
  { id: 'up', label: 'Move up', icon: 'ion:chevron-up-outline' },
  { id: 'remove', label: 'Remove', icon: 'ion:trash-outline', danger: true },
];

async function setup(phone: boolean, options = OPTIONS) {
  media.phone = phone;
  const picked: string[] = [];
  const open = ref(true);
  const Host = defineComponent(() => () =>
    h(SheetMenu, { open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now), title: 'Not included', options, testid: 'block-2-menu', onPick: (id: string) => picked.push(id) }),
  );
  const m = await mountInvoice(Host, { stubs: { IonPopover: overlayStub('IonPopover'), IonModal: overlayStub('IonModal') } });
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

  it('marks the option in use, for the eye and for the ear', async () => {
    const s = await setup(false, [{ ...OPTIONS[0], checked: true }, { ...OPTIONS[1], checked: false }]);
    expect(s.find('block-2-menu-up-checked').attributes('aria-label')).toBe('In use');
    expect(s.find('block-2-menu-remove-checked').exists()).toBe(false);
  });

  it('closes and says what was picked', async () => {
    const s = await setup(false);
    await click(s.find('block-2-menu-remove').element);
    await flush();
    expect(s.picked).toEqual(['remove']);
    expect(s.open.value).toBe(false);
  });
});
