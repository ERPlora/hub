// The ⋮ screen menu at the end of the category strip (WORKBOOK «Vender»): «Full screen» / «Exit full
// screen», the browser's own, for the whole page (the sheets live in the app's root); not there at all
// where the device cannot do it. Android's Back on the installed app closes it, as Escape does (base's `erplora:back`).
import { defineComponent } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SHELL_BACK_EVENT } from '@erplora/ui/shell';
import { expectHeard } from '../../../../../base/frontend/__tests__/native-button';
import { click, mountSale } from '../../__tests__/mount-sale';
import ScreenMenu from './ScreenMenu.vue';
import source from './ScreenMenu.vue?raw';

const PopoverStub = defineComponent({
  name: 'IonPopover',
  props: { isOpen: Boolean, event: { type: null, default: undefined } },
  emits: ['didDismiss'],
  template: '<div v-if="isOpen" data-stub="ion-popover"><slot /></div>',
});
const stubs = { IonPopover: PopoverStub };

const screen = vi.hoisted(() => ({
  capable: true,
  active: false,
  listeners: [] as Array<() => void>,
  toggle: vi.fn(() => Promise.resolve()),
}));

vi.mock('../../lib/fullscreen', () => ({
  isCapable: () => screen.capable,
  isActive: () => screen.active,
  toggle: screen.toggle,
  onChange: (listener: () => void) => {
    screen.listeners.push(listener);
    return () => (screen.listeners = screen.listeners.filter((l) => l !== listener));
  },
}));

/** One press of the system Back, as the shell asks: `true` when the app took it. */
function pressBack(): boolean {
  const ask = new CustomEvent(SHELL_BACK_EVENT, { cancelable: true });
  window.dispatchEvent(ask);
  return ask.defaultPrevented;
}

beforeEach(() => {
  screen.capable = true;
  screen.active = false;
  screen.listeners = [];
  screen.toggle.mockClear();
});

describe('ScreenMenu', () => {
  it('is not painted where the device cannot go full screen', async () => {
    screen.capable = false;
    const m = await mountSale(ScreenMenu, {});
    expect(m.find('pos-screen-menu').exists()).toBe(false);
  });

  it('uses Ionic for the trigger, popover and action', async () => {
    const m = await mountSale(ScreenMenu, { stubs });
    const trigger = m.find('pos-screen-menu');
    expect(trigger.element.tagName.toLowerCase()).toBe('ion-button');
    await click(trigger.element);
    expect(m.find('pos-screen-menu-list').element.tagName.toLowerCase()).toBe('ion-list');
    expect(m.find('pos-fullscreen').element.tagName.toLowerCase()).toBe('ion-item');
  });

  it('⋮ opens the menu with «Full screen», which asks the browser for the page and closes the menu', async () => {
    const m = await mountSale(ScreenMenu, { locale: 'es', stubs });
    const trigger = m.find('pos-screen-menu');
    expect(trigger.attributes('aria-label')).toBe('Pantalla');
    expect(trigger.attributes('aria-expanded')).toBe('false');
    await click(trigger.element);
    expect(trigger.attributes('aria-expanded')).toBe('true');
    const item = m.find('pos-fullscreen');
    expect(item.get('ion-label').element.innerHTML.trim()).toBe('Pantalla completa');
    await click(item.element);
    expect(screen.toggle).toHaveBeenCalledExactlyOnceWith();
    expect(m.find('pos-fullscreen').exists()).toBe(false);
  });

  it('follows the real state (Esc and F11 included): on full screen the item says «Exit full screen»', async () => {
    const m = await mountSale(ScreenMenu, { stubs });
    screen.active = true;
    screen.listeners.forEach((listener) => listener());
    await click(m.find('pos-screen-menu').element);
    expect(m.find('pos-fullscreen').get('ion-label').element.innerHTML.trim()).toBe('Exit full screen');
  });

  it('closes when Ionic dismisses the popover and on Escape', async () => {
    const m = await mountSale(ScreenMenu, { stubs });
    await click(m.find('pos-screen-menu').element);
    m.wrapper.findComponent(PopoverStub).vm.$emit('didDismiss');
    await m.wrapper.vm.$nextTick();
    expect(m.find('pos-fullscreen').exists()).toBe(false);
    await click(m.find('pos-screen-menu').element);
    m.find('pos-screen-menu-list').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await m.wrapper.vm.$nextTick();
    expect(m.find('pos-fullscreen').exists()).toBe(false);
  });

  it('Android’s Back closes the open menu and the till stays; with the menu closed Back is the shell’s', async () => {
    const m = await mountSale(ScreenMenu, { stubs });
    expect(pressBack()).toBe(false);
    await click(m.find('pos-screen-menu').element);
    expect(pressBack()).toBe(true);
    await m.wrapper.vm.$nextTick();
    expect(m.find('pos-fullscreen').exists()).toBe(false);
    expect(m.find('pos-screen-menu').attributes('aria-expanded')).toBe('false');
    expect(pressBack()).toBe(false);
  });

  it('a menu that leaves the screen open no longer answers Back', async () => {
    const m = await mountSale(ScreenMenu, { stubs });
    await click(m.find('pos-screen-menu').element);
    m.wrapper.unmount();
    expect(pressBack()).toBe(false);
  });

  it('gives its trigger a 44px touch target on coarse-pointer devices', () => {
    expect(source).toMatch(
      /@media \(pointer: coarse\)\s*\{\s*\.pos-more__trigger\s*\{[^}]*min-width: 44px;[^}]*min-height: 44px;/s,
    );
  });

  it('a screen reader hears ⋮ expanded while its menu is open and collapsed once it closes', async () => {
    const m = await mountSale(ScreenMenu, { stubs, attachTo: document.body });
    const trigger = () => m.find('pos-screen-menu').element;
    await expectHeard(trigger, 'aria-expanded', 'false');
    await click(trigger());
    await expectHeard(trigger, 'aria-expanded', 'true');
    await click(m.find('pos-fullscreen').element);
    await expectHeard(trigger, 'aria-expanded', 'false');
    m.wrapper.unmount();
  });
});
