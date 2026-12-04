// Test helper of the chat app's pages and components: `mountInShell` with the chat's words over the Email inbox's (whose
// window to connect an account the settings open) and base's.
import type { ApiClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { vi } from 'vitest';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import {
  type BusinessMountOptions,
  click,
  ionValue,
  mountInShell,
  overBase,
  settle,
} from '../../../../base/frontend/__tests__/mount-in-shell';
import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import inboxEn from '../../../email_inbox/frontend/locale/en.json';
import inboxEs from '../../../email_inbox/frontend/locale/es.json';
import en from '../locale/en.json';
import es from '../locale/es.json';

export { business } from '../../../../base/frontend/__tests__/business';
/** The browser's localStorage, which the test environment does not give: `vi.stubGlobal('localStorage', …)`. */
export { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';

/** Owner or admin: the chat's settings (apps.py `role_permissions`) and the inbox's, to connect an account. */
export const OWNER: SessionMe = withMenu('chat', {
  user: { id: '01a16000-0000-7000-8000-0000000000a1', label: 'Lucía' },
  permissions: ['chat.manage', 'chat.public', 'email_inbox.view', 'email_inbox.configure'],
  menu: [],
  apps: [],
  language: 'en',
});

/** A visitor of the public page: nobody signed in. */
export const VISITOR: SessionMe = { user: null, permissions: [], menu: [], apps: [], language: 'en' };

export const CHAT_MESSAGES = overBase({ ...inboxEn, ...en }, { ...inboxEs, ...es });

/** What the public door answers to an operation: a result, a refusal (thrown) or a reply the test holds. */
export type DoorAnswer = unknown | Error | (() => Promise<unknown>);

/** A client of the public door that answers by operation, each answer of a list in turn (the last one repeats), and
 *  keeps what the page called it with. */
export function fakeDoor(answers: Record<string, DoorAnswer | DoorAnswer[]>) {
  const calls: { op: string; input: Record<string, unknown> }[] = [];
  const lists = Object.fromEntries(Object.entries(answers).map(([op, answer]) => [op, Array.isArray(answer) ? [...answer] : [answer]]));
  const call = vi.fn(async (op: string, input: Record<string, unknown>) => {
    calls.push({ op, input });
    const list = lists[op] ?? [];
    const answer = list.length > 1 ? list.shift() : list[0];
    if (answer instanceof Error) throw answer;
    return typeof answer === 'function' ? (answer as () => Promise<unknown>)() : answer;
  });
  return { api: { call } as unknown as ApiClient, calls };
}

type InDoc = { inDoc: (testid: string) => HTMLElement | null };

/** The first step of the chat page, filled in as Carmen and sent: the conversation opens. */
export async function startAsCarmen(page: InDoc): Promise<void> {
  await ionValue(page.inDoc('chat-start-name'), 'Carmen', 'ionInput');
  await ionValue(page.inDoc('chat-start-email'), 'carmen@example.com', 'ionInput');
  await pressEnter(page.inDoc('chat-start'));
  await settle();
}

/** `text` written in the conversation's box and sent. */
export async function writeMessage(page: InDoc, text: string): Promise<void> {
  page.inDoc('support-chat-input')?.dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
  await settle();
  await click(page.inDoc('support-chat-send'));
  await settle();
}

export async function mountChat(component: Component, options: BusinessMountOptions = {}) {
  return mountInShell(component, options, {
    path: '/chat/settings',
    session: OWNER,
    messages: CHAT_MESSAGES,
    inDocFrom: 'component',
  });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
