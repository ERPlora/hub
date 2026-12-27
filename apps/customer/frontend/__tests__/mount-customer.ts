// Test helper of the customer app's pages and components: `mountInShell` with the customer catalogues over base's,
// its list page and its people.
import type { SessionMe } from '@erplora/ui/shell';
import { type Component, defineComponent, h, ref } from 'vue';
import type { Router } from 'vue-router';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import type { ApiCall } from '../../../../packages/ui/src/sdk/__tests__/live-harness';
import { type Answers, flush, mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';

export type { ApiCall } from '../../../../packages/ui/src/sdk/__tests__/live-harness';
export { business, IN_YEN as JAPANESE, POLISH } from '../../../../base/frontend/__tests__/business';

const ALL = ['view', 'manage', 'configure', 'merge', 'export', 'delete', 'erase', 'record_activity'].map((p) => `customer.${p}`);
/** The data permission of the customers' email and phone, which the four roles hold (base/apps.py). */
const CONTACT = 'base.view_customer_contact';

/** `hub_owner` / `hub_admin`: every customer permission. */
export const OWNER: SessionMe = withMenu('customer', {
  user: { id: 'u1', label: 'Ana' },
  permissions: [...ALL, CONTACT],
  menu: [],
  apps: [],
  language: 'en',
});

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

export interface MountOptions {
  props?: Record<string, unknown>;
  path?: string;
  locale?: 'en' | 'es';
  session?: SessionMe;
  stubs?: Record<string, Component | boolean>;
  attachTo?: HTMLElement;
  /** More of what the shell provides (its list tools: `provideListTools`). */
  provide?: Record<symbol, unknown>;
  /** API answers by path, in place before the page mounts (what a link makes it read). */
  answers?: Answers;
  /** The browser's own history with the entries below the page (`browserAt`). */
  router?: Router;
}

/** A JSON answer of the fake API. */
export const json = (data: unknown, status = 200): Response => Response.json(data, { status });

/** The error envelope of the API (`{"error": {code, message, fields?}}`). */
export const refusal = (status: number, code: string, message: string, fields?: Record<string, string>): Response =>
  Response.json({ error: { code, message, ...(fields ? { fields } : {}) } }, { status });

/** What the page sent in a call: its path and its body (POST) or query (GET). */
export function sent(call: ApiCall): { path: string; body: unknown; query: Record<string, string> } {
  const url = new URL(call.url, 'http://a.localhost');
  const body = typeof call.init.body === 'string' ? JSON.parse(call.init.body) : undefined;
  return { path: url.pathname, body, query: Object.fromEntries(url.searchParams) };
}

export async function mountCustomer(component: Component, options: MountOptions = {}) {
  const mounted = await mountInShell(component, options, {
    path: '/customer/customers',
    session: OWNER,
    messages: overBase(en, es),
    provide: options.provide,
    router: options.router,
  });
  return { ...mounted, result: mounted.resultOn };
}

/** A control of these tests' windows, as Ionic Vue sets it. */
export type Control = HTMLElement & { value?: unknown; disabled?: boolean; errorText?: string; checked?: boolean };

/** A FormModal window of these tests with `props`, open in a host that follows its `open`: its controls by test id,
 *  typing as Ionic does and pressing its `<testid>-submit`. */
export async function mountWindow(component: Component, props: Record<string, unknown>, options: { testid: string; locale?: 'en' | 'es' }) {
  const open = ref(true);
  const Host = defineComponent({ setup: () => () => h(component, { ...props, open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) }) });
  const m = await mountCustomer(Host, { attachTo: document.body, locale: options.locale });
  await flush();
  const el = (id: string) => document.querySelector(`[data-testid="${id}"]`) as Control;
  async function type(id: string, value: string) {
    el(id).value = value;
    el(id).dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  async function save() {
    el(`${options.testid}-submit`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await flush();
  }
  return { ...m, open, el, type, save };
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
