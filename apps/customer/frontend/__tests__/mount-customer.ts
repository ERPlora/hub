// Test helper of the customer app's pages and components: `mountInShell` with the customer catalogues over base's,
// its list page and its people.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { appMount, type AppMountOptions, signedIn } from '../../../../base/frontend/__tests__/mount-app';
import { overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import { openWindow, type WindowOptions } from '../../../../base/frontend/__tests__/mount-window';
import en from '../locale/en.json';
import es from '../locale/es.json';

export type { ApiCall } from '../../../../packages/ui/src/sdk/__tests__/live-harness';
export { business, IN_YEN as JAPANESE, POLISH } from '../../../../base/frontend/__tests__/business';

const ALL = ['view', 'manage', 'configure', 'merge', 'export', 'delete', 'erase', 'record_activity'].map((p) => `customer.${p}`);
/** The data permission of the customers' email and phone, which the four roles hold (base/apps.py). */
const CONTACT = 'base.view_customer_contact';

/** `hub_owner` / `hub_admin`: every customer permission. */
export const OWNER = signedIn('customer', [...ALL, CONTACT]);

/** `hub_manager`: everything but deleting and erasing. */
export const MANAGER: SessionMe = withMenu('customer', {
  ...OWNER,
  permissions: [...ALL.filter((p) => p !== 'customer.delete' && p !== 'customer.erase'), CONTACT],
});

/** `hub_employee`: views and manages cards (role_permissions of apps.py). */
export const EMPLOYEE: SessionMe = withMenu('customer', { ...OWNER, permissions: ['customer.view', 'customer.manage', CONTACT] });

/** Only sees. */
export const VIEWER: SessionMe = withMenu('customer', { ...OWNER, permissions: ['customer.view', CONTACT] });

/** Manages cards without seeing the customers' email and phone, as a role the business makes may. */
export const WITHOUT_CONTACT: SessionMe = withMenu('customer', { ...OWNER, permissions: ['customer.view', 'customer.manage'] });

/** The error envelope of the API (`{"error": {code, message, fields?}}`). */
export const refusal = (status: number, code: string, message: string, fields?: Record<string, string>): Response =>
  Response.json({ error: { code, message, ...(fields ? { fields } : {}) } }, { status });

const mount = appMount({ path: '/customer/customers', session: OWNER, messages: overBase(en, es) });

export async function mountCustomer(component: Component, options: AppMountOptions = {}) {
  const mounted = await mount(component, options);
  return { ...mounted, result: mounted.resultOn };
}

/** A FormModal window of Customers with `props`, open (base's `openWindow`). */
export const mountWindow = (component: Component, props: Record<string, unknown>, options: Omit<WindowOptions, 'props'>) =>
  openWindow(mountCustomer, component, { ...options, props });

export * from '../../../../base/frontend/__tests__/mount-window';
export type { AppMountOptions as MountOptions };
export * from '../../../../base/frontend/__tests__/mount-in-shell';
