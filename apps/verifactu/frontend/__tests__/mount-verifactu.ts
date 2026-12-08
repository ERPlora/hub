// Test helper of the verifactu app's pages and components: `mountInShell` with the verifactu catalogues over
// base's, its records page and its people.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { type BusinessMountOptions, mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import { ComposableHost } from './composable-host';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** Every permission of the verifactu app (owner, admin: apps.py `role_permissions`) and what its screens
 *  use of Invoicing (the test invoice). */
export const VERIFACTU_PERMISSIONS = [
  'verifactu.view_record',
  'verifactu.add_record',
  'verifactu.transmit_record',
  'verifactu.correct_record',
  'verifactu.configure',
];

/** The owner (and the admin): every permission of the app. */
export const OWNER: SessionMe = withMenu('verifactu', {
  user: { id: 'u1', label: 'Ana' },
  permissions: [...VERIFACTU_PERMISSIONS, 'invoice.view_invoice', 'invoice.add_invoice'],
  menu: [],
  apps: [],
  language: 'en',
});

/** The manager: watches and pushes the queue; no correcting, cancelling nor configuring. */
export const MANAGER: SessionMe = withMenu('verifactu', {
  ...OWNER,
  permissions: ['verifactu.view_record', 'verifactu.add_record', 'verifactu.transmit_record', 'invoice.view_invoice'],
});

/** The employee, as the role comes: watches and pushes the queue as the manager does. */
export const EMPLOYEE: SessionMe = withMenu('verifactu', {
  ...OWNER,
  permissions: ['verifactu.view_record', 'verifactu.add_record', 'verifactu.transmit_record', 'invoice.view_invoice'],
});

/** The accountancy firm: reads the records and sends nothing. */
export const ACCOUNTANT: SessionMe = withMenu('verifactu', {
  ...OWNER,
  permissions: ['verifactu.view_record', 'invoice.view_invoice'],
});

/** What a test mounts a screen with; Records reads its total in the business's money, so a test can say how the
 *  business answers. */
export type MountOptions = BusinessMountOptions & {
  /** More of what the shell provides (its list tools: `provideListTools`). */
  provide?: Record<symbol, unknown>;
};

export async function mountVerifactu(component: Component, options: MountOptions = {}) {
  return mountInShell(component, options, {
    path: '/verifactu/records',
    session: OWNER,
    messages: overBase(en, es),
    inDocFrom: 'component',
    provide: options.provide,
  });
}

/** Mounts `use` (a composable call) inside a component of the verifactu app's harness. */
export function mountComposable(use: () => void, options: Omit<MountOptions, 'props'> = {}) {
  return mountVerifactu(ComposableHost, { ...options, props: { use } });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
