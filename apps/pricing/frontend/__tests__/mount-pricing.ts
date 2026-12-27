// Test helper of the pricing app's pages and components: `mountInShell` with its catalogues, the price lists and its
// people.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';
import type { Router } from 'vue-router';

import { type BusinessMountOptions, mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** Owner, admin or manager: `pricing.*` (apps.py `role_permissions`); they read Inventory, Services and
 *  Customers for the pickers, all three on in the business. */
export const MANAGER: SessionMe = {
  user: { id: '1', label: 'Marta' },
  permissions: ['pricing.view', 'pricing.manage', 'inventory.view_product', 'service.view_service', 'customer.view'],
  menu: [],
  apps: [
    { label: 'inventory', state: 'on' },
    { label: 'service', state: 'on' },
    { label: 'customer', state: 'on' },
  ],
  language: 'en',
};

/** The same manager in a business without Services (a restaurant): nothing of it is offered. */
export const WITHOUT_SERVICES: SessionMe = { ...MANAGER, apps: MANAGER.apps.filter((app) => app.label !== 'service') };

/** The two ways Services is out of the person's reach: off in the business, or its services not theirs to read. */
export const SERVICES_OUT_OF_REACH: [string, SessionMe][] = [
  ['without Services on in the business', WITHOUT_SERVICES],
  ['without reading the services', { ...MANAGER, permissions: MANAGER.permissions.filter((permission) => permission !== 'service.view_service') }],
];

/** An employee only views the lists and the rules and asks for prices. */
export const EMPLOYEE: SessionMe = { ...MANAGER, user: { id: '2', label: 'Bea' }, permissions: ['pricing.view'] };

/** What a pricing test says of the mount (the business its pages follow, too), and the browser's own history with the
 *  entries below the page (`browserAt`). */
export interface MountOptions extends BusinessMountOptions {
  router?: Router;
}

export async function mountPricing(component: Component, options: MountOptions = {}) {
  return mountInShell(component, options, { path: '/pricing/lists', session: MANAGER, messages: overBase(en, es), router: options.router });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
