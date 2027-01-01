// Test helper of the email inbox's pages and components: `mountInShell` with the inbox's words over Customers' (its
// CustomerSearch) and base's, its people and the rows its tests share.
import type { SessionMe } from '@erplora/ui/shell';
import { vi } from 'vitest';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import customerEn from '../../../customer/frontend/locale/en.json';
import customerEs from '../../../customer/frontend/locale/es.json';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { ConversationOut, ConversationPage, EmailAccountOut, MessageOut } from '../../../../frontend/generated/operation-types/email_inbox';
import InboxPage from '../pages/InboxPage.vue';

// A test never leaves the page for Microsoft's: `leaveTo` hands the address to `leaving`, which the test reads.
vi.mock('../../../../base/frontend/lib/access', async (original) => ({
  ...(await original<typeof import('../../../../base/frontend/lib/access')>()),
  leaveTo: (url: string) => leaving(url),
}));

/** Where the page would have left for (`leaveTo`). */
export const leaving = vi.fn<(url: string) => void>();

/** An administrator: every permission of the inbox (apps.py `role_permissions`), and Customers'. */
export const ADMIN: SessionMe = withMenu('email_inbox', {
  user: { id: '01a16000-0000-7000-8000-0000000000a1', label: 'Lucía' },
  permissions: [
    'email_inbox.view',
    'email_inbox.reply',
    'email_inbox.assign',
    'email_inbox.configure',
    'customer.view',
    'customer.manage',
    'base.view_customer_contact',
  ],
  menu: [],
  apps: [],
  language: 'en',
});

/** An employee: reads, answers and takes conversations for themselves; no Settings. */
export const EMPLOYEE: SessionMe = withMenu('email_inbox', {
  ...ADMIN,
  user: { id: '01a16000-0000-7000-8000-0000000000b2', label: 'Marta' },
  permissions: ['email_inbox.view', 'email_inbox.reply', 'customer.view', 'customer.manage', 'base.view_customer_contact'],
});

/** Somebody who may read the inbox but not answer from it. */
export const READER: SessionMe = withMenu('email_inbox', { ...EMPLOYEE, permissions: ['email_inbox.view'] });

export interface MountOptions {
  props?: Record<string, unknown>;
  path?: string;
  locale?: 'en' | 'es';
  session?: SessionMe;
  stubs?: Record<string, Component | boolean>;
  api?: (call: { url: string; init: RequestInit }) => Response | Promise<Response>;
  /** More to provide for this test (`provideListTools` of the shell's list tools). */
  provide?: Record<string | symbol, unknown>;
  /** Mounted in the document, where focus can land. */
  attachTo?: HTMLElement;
}

export async function mountInbox(component: Component, options: MountOptions = {}) {
  return mountInShell(component, options, {
    path: '/email_inbox/inbox',
    session: ADMIN,
    messages: overBase({ ...customerEn, ...en }, { ...customerEs, ...es }),
    inDocFrom: 'component',
  });
}

/** The inbox's page, live, on a business in Madrid; asking to read the accounts now is answered «1 read». */
export async function mountInboxPage(options: MountOptions = {}) {
  const m = await mountInbox(InboxPage, { api: () => Response.json({ accounts: 1 }), ...options });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  return m;
}

export const account = (over: Partial<EmailAccountOut> = {}): EmailAccountOut => ({
  id: 'a1',
  address: 'citas@salon.example',
  status: 'connected',
  status_message: '',
  transport: 'imap',
  unread: 2,
  connected_at: '2026-11-01T09:00:00Z',
  synced_at: '2026-12-03T09:55:00Z',
  unreachable_since: null,
  people: null,
  connected_by: null,
  signed_in_as: null,
  imap_host: null,
  imap_port: null,
  imap_security: null,
  imap_username: null,
  smtp_host: null,
  smtp_port: null,
  smtp_security: null,
  smtp_username: null,
  ...over,
});

export const conversation = (over: Partial<ConversationOut> = {}): ConversationOut => ({
  id: 'c1',
  account_id: 'a1',
  account_address: 'citas@salon.example',
  contact_address: 'carmen@correo.example',
  contact_name: 'Carmen Ruiz',
  display_name: 'Carmen Ruiz',
  subject: 'Cambiar mi cita del viernes',
  customer_id: null,
  customer_name: '',
  assigned_to_id: null,
  assigned_to_name: '',
  status: 'open',
  view: 'important',
  unread_count: 1,
  has_attachments: false,
  last_message_at: '2026-12-03T09:42:00Z',
  last_message_subject: 'Cambiar mi cita del viernes',
  last_message_preview: '¿Podría pasar la cita del viernes?',
  last_message_direction: 'inbound',
  last_inbound_at: '2026-12-03T09:42:00Z',
  awaiting_reply: true,
  created_at: '2026-12-03T09:42:00Z',
  draft_author_id: null,
  draft_author_name: '',
  scheduled_state: '',
  ...over,
});

export const conversationPage = (rows: ConversationOut[], over: Partial<ConversationPage> = {}): ConversationPage => ({
  rows,
  total: rows.length,
  limit: 50,
  offset: 0,
  unread: [],
  ...over,
});

export const message = (over: Partial<MessageOut> = {}): MessageOut => ({
  id: 'm1',
  conversation_id: 'c1',
  direction: 'inbound',
  origin: 'mailbox',
  status: 'received',
  from_name: 'Carmen Ruiz',
  from_address: 'carmen@correo.example',
  to: [{ address: 'citas@salon.example', name: '' }],
  cc: [],
  bcc: [],
  reply_to: [],
  subject: 'Cambiar mi cita del viernes',
  sent_at: '2026-12-03T09:42:00Z',
  text: '¿Podría pasar la cita del viernes a las 17:00?',
  quoted: '',
  html: '',
  attachments: [],
  incomplete: false,
  sent_by_name: '',
  error_code: '',
  error_message: '',
  answers_id: null,
  ...over,
});

/** A prop of a component a test found: the found wrapper of a component of the library is typed without its props. */
export function prop<T = unknown>(found: { props: () => unknown }, name: string): T {
  return (found.props() as Record<string, unknown>)[name] as T;
}

/** What a person reads in `html`: Ionic's scoped labels patch their text for their slots, so a test reads the
 *  markup's text instead. */
/** What a field says under itself and whether it is marked, as FormModal paints a refused field. */
export function marked(field: { element: Element; classes: (name: string) => boolean }): [string | undefined, boolean] {
  return [(field.element as HTMLElement & { errorText?: string }).errorText, field.classes('ion-invalid')];
}

export function markupText(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
