// Test helper of the WhatsApp inbox's pages and components: `mountInShell` with its catalogues over Customers' (for its
// CustomerSearch), the inbox and its people.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { type Answers, mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import customerEn from '../../../customer/frontend/locale/en.json';
import customerEs from '../../../customer/frontend/locale/es.json';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** An administrator: every permission of the inbox (apps.py `role_permissions`), and Customers'; not the owner. */
export const ADMIN: SessionMe = withMenu('whatsapp_inbox', {
  user: { id: '1', label: 'Ana' },
  permissions: [
    'whatsapp_inbox.view',
    'whatsapp_inbox.reply',
    'whatsapp_inbox.assign',
    'whatsapp_inbox.configure',
    'whatsapp_inbox.erase',
    'customer.view',
    'customer.manage',
    // The customers' number and email, which the four roles see (base/apps.py).
    'base.view_customer_contact',
  ],
  menu: [],
  apps: [],
  language: 'en',
});

/** The owner: all the administrator has, and the business is theirs. */
export const OWNER: SessionMe = withMenu('whatsapp_inbox', { ...ADMIN, permissions: [...ADMIN.permissions, 'base.own_business'] });

/** A manager: reads, answers and assigns anybody; no settings, no erasing. */
export const MANAGER: SessionMe = withMenu('whatsapp_inbox', {
  ...ADMIN,
  permissions: ['whatsapp_inbox.view', 'whatsapp_inbox.reply', 'whatsapp_inbox.assign', 'customer.view', 'customer.manage', 'base.view_customer_contact'],
});

/** An employee: reads, answers and takes conversations for themselves. */
export const EMPLOYEE: SessionMe = withMenu('whatsapp_inbox', {
  ...ADMIN,
  // The person of the business's database (base.HubUser), as base.session.me says it.
  user: { id: '01a16000-0000-7000-8000-0000000000b2', label: 'Luis' },
  permissions: ['whatsapp_inbox.view', 'whatsapp_inbox.reply', 'customer.view', 'customer.manage', 'base.view_customer_contact'],
});

/** An employee in a role the business made without the customers' contact details. */
export const WITHOUT_CONTACT: SessionMe = withMenu('whatsapp_inbox', {
  ...EMPLOYEE,
  permissions: EMPLOYEE.permissions.filter((p) => p !== 'base.view_customer_contact'),
});

export interface MountOptions {
  props?: Record<string, unknown>;
  path?: string;
  locale?: 'en' | 'es';
  session?: SessionMe;
  stubs?: Record<string, Component | boolean>;
  /** Answers the API calls from before the mount: what a component asks as it mounts gets it. */
  api?: (call: { url: string; init: RequestInit }) => Response;
  /** The API's answers by path, from before the mount. */
  answers?: Answers;
}

export async function mountInbox(component: Component, options: MountOptions = {}) {
  return mountInShell(component, options, {
    path: '/whatsapp_inbox/inbox',
    session: OWNER,
    messages: overBase({ ...customerEn, ...en }, { ...customerEs, ...es }),
    inDocFrom: 'component',
  });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
