// Test helper of the pricing app's pages and components: `mountInShell` with its catalogues, the price lists and its
// people.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { mountInShell, type MountOptions } from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** Owner, admin or manager: `pricing.*` (apps.py `role_permissions`); they read Inventory, Services and
 *  Customers for the pickers, and open both entries of the app's menu. */
export const MANAGER: SessionMe = withMenu('pricing', {
  user: { id: '1', label: 'Marta' },
  permissions: ['pricing.view', 'pricing.manage', 'inventory.view_product', 'service.view_service', 'customer.view'],
  menu: [],
  apps: [],
  language: 'en',
});

/** An employee only views the lists and the rules and asks for prices: no entry of the menu is theirs. */
export const EMPLOYEE: SessionMe = withMenu('pricing', { ...MANAGER, user: { id: '2', label: 'Bea' }, permissions: ['pricing.view'] });

export async function mountPricing(component: Component, options: MountOptions = {}) {
  return mountInShell(component, options, { path: '/pricing/lists', session: MANAGER, messages: { en, es } });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
