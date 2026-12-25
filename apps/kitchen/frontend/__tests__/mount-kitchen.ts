// Test helper of the kitchen app's pages and components: `mountInShell` with its catalogues, the display and its people.
// A test that opens a popover passes `stubs: { IonPopover: PopoverStub }`.
import type { SessionMe } from '@erplora/ui/shell';
import { type Component, defineComponent } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { mountInShell, type MountOptions, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** Owner, admin or manager: `kitchen.*` (apps.py `role_permissions`), listed one by one. */
export const OWNER: SessionMe = withMenu('kitchen', {
  user: { id: '1', label: 'Ana' },
  permissions: [
    'kitchen.view_ticket',
    'kitchen.add_ticket',
    'kitchen.change_ticket',
    'kitchen.complete_ticket',
    'kitchen.cancel_ticket',
    'kitchen.delete_ticket',
    'kitchen.manage_station',
    'kitchen.change_settings',
    'kitchen.view_log',
    'inventory.view_product',
  ],
  menu: [],
  apps: [],
  language: 'en',
});

/** The cook and the waiter: they move states; no cancel, no delete, no stations, no settings. */
export const EMPLOYEE: SessionMe = withMenu('kitchen', {
  ...OWNER,
  user: { id: '2', label: 'Luis' },
  permissions: [
    'kitchen.view_ticket',
    'kitchen.add_ticket',
    'kitchen.change_ticket',
    'kitchen.complete_ticket',
    'kitchen.view_log',
    'inventory.view_product',
  ],
});

/** Who may only look at the board (no change, no serve). */
export const VIEWER: SessionMe = withMenu('kitchen', {
  ...OWNER,
  user: { id: '3', label: 'Eva' },
  permissions: ['kitchen.view_ticket'],
});

/** Ionic's popover as a plain box that shows its content while open (Ionic's overlay does not present in happy-dom). */
export const PopoverStub = defineComponent({
  name: 'IonPopover',
  props: { isOpen: Boolean, event: { type: null, default: undefined } },
  emits: ['willDismiss', 'didDismiss'],
  // Ionic says it is gone however it was closed, by the person or by the page.
  watch: {
    isOpen(open: boolean): void {
      if (!open) this.$emit('didDismiss');
    },
  },
  template: '<div v-if="isOpen" data-stub="ion-popover"><slot /></div>',
});

/** The words inside an element as a person reads them (Ionic's label patches its own textContent in happy-dom). */
export const said = (el: Element): string => el.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** `provide`: more of what the shell gives app-wide, such as its list tools (`provideListTools`). */
export async function mountKitchen(component: Component, options: MountOptions & { provide?: Record<symbol, unknown> } = {}) {
  return mountInShell(component, options, { path: '/kitchen/display', session: OWNER, messages: overBase(en, es), provide: options.provide });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
