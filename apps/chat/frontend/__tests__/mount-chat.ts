// Test helper of the chat app's pages and components: `mountInShell` with the chat's words over base's.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import {
  type BusinessMountOptions,
  click,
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

export const CHAT_MESSAGES = overBase(en, es);

type InDoc = { inDoc: (testid: string) => HTMLElement | null };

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
