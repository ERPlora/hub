// Test helper of the chat app's pages and components: `mountInShell` with the chat's words over base's.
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
import en from '../locale/en.json';
import es from '../locale/es.json';

export { business } from '../../../../base/frontend/__tests__/business';
/** The browser's localStorage, which the test environment does not give: `vi.stubGlobal('localStorage', …)`. */
export { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';

/** Owner or admin: the chat's settings (apps.py `role_permissions`). */
export const OWNER: SessionMe = withMenu('chat', {
  user: { id: '01a16000-0000-7000-8000-0000000000a1', label: 'Lucía' },
  permissions: ['chat.reply', 'chat.manage', 'chat.public'],
  menu: [],
  apps: [],
  language: 'en',
});

/** Somebody of the team who answers the chat (`hub_employee`): the conversations, not the settings. */
export const TEAM: SessionMe = withMenu('chat', {
  user: { id: '01a16000-0000-7000-8000-0000000000b7', label: 'Marta' },
  permissions: ['chat.reply'],
  menu: [],
  apps: [{ label: 'chat', state: 'on' }],
  language: 'en',
});

/** A visitor of the public page: nobody signed in. */
export const VISITOR: SessionMe = { user: null, permissions: [], menu: [], apps: [], language: 'en' };

export const CHAT_MESSAGES = overBase(en, es);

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

/** Carmen's email written above the box of a conversation not started yet, to go with its first message. */
export async function startAsCarmen(page: InDoc): Promise<void> {
  await ionValue(page.inDoc('chat-start-email'), 'carmen@example.com', 'ionInput');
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

/** A piece of the team's side, on the conversations' screen, signed in as `TEAM`. */
export async function mountTeam(component: Component, options: BusinessMountOptions = {}) {
  return mountInShell(component, options, {
    path: '/chat/conversations',
    session: TEAM,
    messages: CHAT_MESSAGES,
    inDocFrom: 'component',
  });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
